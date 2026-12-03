import { existsSync } from 'node:fs';
import path from 'node:path';
import { analyzeAgentsMd, type BlockSkill } from './agents-md.js';
import { loadInstalled, type SkillPayload } from './catalog.js';
import { applyChanges, type ApplyResult } from './changes.js';
import { AGENTS_MD, SKILLS_DIR } from './constants.js';
import type { Ctx } from './context.js';
import { readText } from './fs-safe.js';
import { findSkillConflicts, planSetup, renamePayload, unflaggedRules, type SetupInput, type SetupPlan } from './setup.js';
import { readSkillMeta, validateName } from './skill-format.js';
import { out, spinner } from './ui/output.js';
import { confirm, select, text } from './ui/prompts.js';
import { theme } from './ui/theme.js';
import { changeSetEntries, renderTree } from './ui/tree.js';

export type ConflictDecision = SkillPayload | 'skip';

/**
 * Asks what to do for each incoming skill whose name is already taken. Returns a map of
 * replacements: a renamed or overwrite-flagged payload, or 'skip'. Non-interactive runs
 * return an empty map and rely on --force (overwrite) or the default (keep existing).
 */
export async function resolveSkillConflicts(ctx: Ctx, payloads: SkillPayload[]): Promise<Map<SkillPayload, ConflictDecision>> {
  const decisions = new Map<SkillPayload, ConflictDecision>();
  if (!ctx.interactive || ctx.force) return decisions;
  const conflicts = await findSkillConflicts(ctx.root, payloads);
  if (!conflicts.length) return decisions;

  const taken = new Set([...(await loadInstalled(ctx.root)).map((s) => s.id), ...payloads.map((p) => p.name)]);
  for (const payload of conflicts) {
    const installed = existsSync(path.join(ctx.root, SKILLS_DIR, payload.name));
    const choice = await select<'keep' | 'overwrite' | 'rename'>({
      message: `A skill named ${theme.code(payload.name)} already ${installed ? 'exists in .agents/skills' : 'is in this batch'}. Incoming copy is from ${payload.origin}.`,
      options: [
        { value: 'rename', label: 'Rename the incoming skill', hint: 'keep both' },
        { value: 'keep', label: 'Keep the existing one', hint: 'the incoming copy is not installed' },
        ...(installed ? [{ value: 'overwrite' as const, label: 'Replace the existing one', hint: 'old copy goes to backup' }] : []),
      ],
    });
    if (choice === 'keep') decisions.set(payload, 'skip');
    else if (choice === 'overwrite') decisions.set(payload, { ...payload, overwrite: true });
    else {
      let suggestion = `${payload.name}-2`;
      for (let i = 3; taken.has(suggestion); i++) suggestion = `${payload.name}-${i}`;
      const name = await text({
        message: 'New name',
        initialValue: suggestion,
        validate: (v) => validateName(v ?? '') ?? (taken.has(v ?? '') ? 'That name is taken.' : undefined),
      });
      taken.add(name);
      decisions.set(payload, renamePayload(payload, name));
    }
  }
  return decisions;
}

/** Asks how to handle AGENTS.md content that overlaps the managed block. Non-interactive runs keep the defaults. */
async function askAboutAgentsMd(ctx: Ctx, input: SetupInput): Promise<SetupInput> {
  if (!ctx.interactive) return input;
  const agents = await readText(path.join(ctx.root, AGENTS_MD));
  if (agents === null) return input;
  const analysis = analyzeAgentsMd(agents);
  const next = { ...input };

  if (analysis.overlapping.length && next.agentsSections === undefined) {
    const list = analysis.overlapping.map((h) => theme.code(`## ${h}`)).join(', ');
    next.agentsSections = await select<'replace' | 'keep'>({
      message: `AGENTS.md already has ${list}, which the generated skills list also writes. Keeping both lists them twice.`,
      options: [
        { value: 'replace', label: 'Replace them with the generated list', hint: 'the original AGENTS.md goes to backup' },
        { value: 'keep', label: 'Keep both' },
      ],
    });
  }

  const skills = new Map<string, BlockSkill>((await loadInstalled(ctx.root)).map((s) => [s.id, s]));
  for (const p of input.payloads ?? []) skills.set(p.name, { ...readSkillMeta(p.files['SKILL.md']?.toString('utf8') ?? '', p.name), id: p.name });
  const unflagged = unflaggedRules(analysis, skills);
  if (unflagged.length && next.markRules === undefined) {
    next.markRules = await confirm({
      message: `AGENTS.md lists ${unflagged.map((id) => theme.code(id)).join(', ')} as always-on rules, but their SKILL.md doesn't. Add \`metadata.always-on: "true"\` so they stay rules?`,
      initialValue: true,
    });
  }
  return next;
}

/** Plans the setup and, when real files block links, offers to back them up and re-plans. */
export async function planWithPrompts(ctx: Ctx, input: SetupInput): Promise<SetupPlan> {
  const base: SetupInput = await askAboutAgentsMd(ctx, {
    ...input,
    onSkillConflict: ctx.force ? 'overwrite' : input.onSkillConflict,
    onLinkConflict: ctx.force ? 'backup' : input.onLinkConflict,
  });
  let plan = await planSetup(ctx.root, base);
  if (plan.linkConflicts.length && ctx.interactive) {
    const list = plan.linkConflicts.map((s) => `  ${theme.code(s.path)}`).join('\n');
    const ok = await confirm({
      message: `These real files are where links should go:\n${list}\n  Back them up to .ai-skill-master/backup and replace them with links?`,
      initialValue: true,
    });
    if (ok) plan = await planSetup(ctx.root, { ...base, onLinkConflict: 'backup' });
  }
  return plan;
}

/** Shows the file-tree preview, asks for confirmation, then applies. Returns null when nothing was applied. */
export async function reviewAndApply(ctx: Ctx, plan: SetupPlan, title = 'Planned changes'): Promise<ApplyResult | null> {
  for (const warning of plan.cs.warnings) out.warn(warning);
  if (plan.cs.isEmpty) {
    if (plan.cs.warnings.length) out.info('Nothing to change.');
    else out.success('Everything is already up to date. Nothing to change.');
    return null;
  }
  if (plan.sectionsReplaced.length) {
    const one = plan.sectionsReplaced.length === 1;
    out.info(
      `AGENTS.md: replacing your ${plan.sectionsReplaced.map((h) => `"${h}"`).join(' and ')} section${one ? '' : 's'} with the generated list so nothing is listed twice. The original goes to backup.`,
    );
  }
  if (plan.rulesMarked.length) {
    const one = plan.rulesMarked.length === 1;
    out.info(`Marking ${plan.rulesMarked.join(', ')} as always-on, because AGENTS.md lists ${one ? 'it as a rule' : 'them as rules'}.`);
  }
  out.note(renderTree(changeSetEntries(plan.cs)), title);
  if (ctx.dryRun) {
    out.info('Dry run: nothing was written. Run again without --dry-run to apply.');
    return null;
  }
  if (ctx.interactive && !(await confirm({ message: 'Apply these changes?', initialValue: true }))) {
    out.info('No changes made.');
    return null;
  }
  const s = spinner();
  s.start('Writing files and links');
  const result = await applyChanges(plan.cs);
  s.stop('Changes applied');
  reportLinks(result);
  return result;
}

export function reportLinks(result: ApplyResult): void {
  const junctions = result.links.filter((l) => l.result === 'junction');
  const stubs = result.links.filter((l) => l.result === 'stub');
  if (junctions.length) {
    out.info(
      `Created ${junctions.length} folder link(s) as Windows junctions because symlinks need Developer Mode. ` +
        'They work locally; git does not store junctions, so teammates should run `npx ai-skill-master link` after cloning.',
    );
  }
  if (stubs.length) {
    out.warn(
      `Windows refused file symlinks, so ${stubs.map((s) => s.spec.path).join(', ')} ${stubs.length === 1 ? 'is a stub' : 'are stubs'} pointing to AGENTS.md. ` +
        'Turn on Developer Mode (Settings > System > For developers) and run `npx ai-skill-master link` for real links.',
    );
  }
  if (result.backups.length) out.info(`Backed up ${result.backups.length} item(s) to .ai-skill-master/backup/${result.backupStamp}.`);
  if (result.gitSymlinks) out.info('Set `git config core.symlinks true` so the links survive commits on Windows.');
}

export function applyDecisions<T extends { skill?: SkillPayload }>(
  items: T[],
  decisions: Map<SkillPayload, ConflictDecision>,
): T[] {
  return items.map((item) => {
    if (!item.skill) return item;
    const d = decisions.get(item.skill);
    if (!d) return item;
    return { ...item, skill: d === 'skip' ? undefined : d };
  });
}

export function applyPayloadDecisions(payloads: SkillPayload[], decisions: Map<SkillPayload, ConflictDecision>): SkillPayload[] {
  return payloads.flatMap((p) => {
    const d = decisions.get(p);
    if (!d) return [p];
    return d === 'skip' ? [] : [d];
  });
}

export async function runSetup(ctx: Ctx, input: SetupInput, title?: string): Promise<{ plan: SetupPlan; result: ApplyResult | null }> {
  const plan = await planWithPrompts(ctx, input);
  const result = await reviewAndApply(ctx, plan, title);
  return { plan, result };
}
