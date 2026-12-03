import type { SkillPayload } from '../catalog.js';
import { makeCtx, parseList, type GlobalOptions } from '../context.js';
import { detectExisting } from '../detect/index.js';
import { applyDecisions, applyPayloadDecisions, planWithPrompts, resolveSkillConflicts, reviewAndApply, runSetup } from '../flow.js';
import { hashFiles } from '../fs-safe.js';
import { detectLinkedTools } from '../links.js';
import { renamePayload } from '../setup.js';
import { readSkillMeta, truncate } from '../skill-format.js';
import { openSource } from '../sources/index.js';
import { discoverSkills, type FoundSkill } from '../sources/discover.js';
import { queueLockWrite, readLock } from '../sources/lock.js';
import { describeSource, parseSource, type Source } from '../sources/parse.js';
import { TOOLS, type ToolId } from '../tools.js';
import { out, spinner } from '../ui/output.js';
import { confirm, multiselect, text } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';
import { pickMigrations } from './init.js';

export interface ImportOptions extends GlobalOptions {
  local?: boolean;
  skills?: string;
  all?: boolean;
}

/** `asm import --local`: migrate skills and instructions other tools already use in this repo. */
async function importLocal(opts: ImportOptions, nested: boolean): Promise<void> {
  const ctx = makeCtx(opts, nested);
  const detected = await detectExisting(ctx.root);
  if (!detected.length) {
    out.info('No existing Claude, Cursor, Copilot or Gemini skills or instructions found in this project.');
    return;
  }
  let migrate = await pickMigrations(ctx, detected);
  if (!migrate.length) return;
  migrate = applyDecisions(migrate, await resolveSkillConflicts(ctx, migrate.flatMap((m) => (m.skill ? [m.skill] : []))));
  // Re-link the tools whose files were moved so they keep working.
  const tools = [...new Set<ToolId>([...migrate.map((m) => m.tool), ...(await detectLinkedTools(ctx.root))])];
  const { plan, result } = await runSetup(ctx, { migrate, linkTools: tools }, 'Migration');
  if (result) out.success(`Migrated ${migrate.length} item(s); ${plan.written.length} skill(s) now live in .agents/skills.`);
}

function previewSkill(skill: FoundSkill): void {
  const md = skill.files['SKILL.md']?.toString('utf8') ?? '';
  const title = `${skill.id}${skill.plugin ? ` · plugin ${skill.plugin}` : ''} · ${skill.relDir || '(repo root)'}`;
  out.note(md.trimEnd(), title);
  for (const w of skill.warnings) out.warn(`${skill.id}: ${w}`);
  const others = Object.keys(skill.files).filter((f) => f !== 'SKILL.md');
  if (others.length) out.info(`${skill.id} also includes: ${others.slice(0, 10).join(', ')}${others.length > 10 ? ', …' : ''}`);
}

async function chooseSkills(found: FoundSkill[], opts: ImportOptions, interactive: boolean): Promise<FoundSkill[]> {
  const names = parseList(opts.skills);
  if (names) {
    const missing = names.filter((n) => !found.some((f) => f.id === n));
    if (missing.length) throw new Error(`Not found in source: ${missing.join(', ')}. Available: ${found.map((f) => f.id).join(', ')}.`);
    return found.filter((f) => names.includes(f.id));
  }
  if (opts.all || found.length === 1) return found;
  if (!interactive) {
    throw new Error(`Found ${found.length} skills: ${found.map((f) => f.id).join(', ')}. Pick with --skills a,b or use --all.`);
  }
  return multiselect<string>({
    message: `Found ${found.length} skills. Which do you want to import?`,
    options: found.map((f) => ({
      value: f.id,
      label: f.plugin ? `${f.id} ${theme.dim(`(${f.plugin})`)}` : f.id,
      hint: `${f.warnings.length ? '⚠ has scripts · ' : ''}${truncate(f.description || 'no description', 60)}`,
    })),
    required: true,
    maxItems: 14,
  }).then((ids) => found.filter((f) => ids.includes(f.id)));
}

export async function importCommand(source: string | undefined, opts: ImportOptions, nested = false): Promise<void> {
  if (!nested) out.intro('Import skills');
  if (opts.local) return importLocal(opts, nested);
  const ctx = makeCtx(opts, nested);

  let raw = source;
  if (!raw) {
    if (!ctx.interactive) throw new Error('Give a source: `asm import owner/repo`, a GitHub URL, or a folder. Use --local to migrate this repo.');
    raw = await text({
      message: 'Where are the skills? (owner/repo, owner/repo/path, GitHub URL, or a local folder)',
      placeholder: 'blader/humanizer',
      validate: (v) => {
        try {
          parseSource(v ?? '', ctx.root);
          return undefined;
        } catch (err) {
          return (err as Error).message;
        }
      },
    });
  }
  const src: Source = parseSource(raw, ctx.root);

  const s = spinner();
  s.start(`Fetching ${describeSource(src)}`);
  let opened;
  try {
    opened = await openSource(src);
  } catch (err) {
    s.error('Fetch failed');
    throw err;
  }
  try {
    const found = await discoverSkills(opened.dir, opened.subpath, opened.fallbackName);
    s.stop(`Found ${found.length} skill${found.length === 1 ? '' : 's'} in ${describeSource(src)}${opened.sha ? theme.dim(` @ ${opened.sha.slice(0, 7)}`) : ''}`);
    if (opened.skipped.length) {
      out.info(`Not extracted (links and oversized files are never unpacked): ${opened.skipped.slice(0, 5).join(', ')}${opened.skipped.length > 5 ? ', …' : ''}`);
    }
    if (!found.length) throw new Error('No SKILL.md files found in that source.');

    const chosen = await chooseSkills(found, opts, ctx.interactive);
    if (ctx.interactive) {
      out.step('Review what your agents will be told to do. Skills are instructions, so only import ones you trust.');
      for (const skill of chosen) previewSkill(skill);
      if (!(await confirm({ message: `Import ${chosen.length} skill(s)?`, initialValue: true }))) {
        out.info('Nothing imported.');
        return;
      }
    } else {
      for (const skill of chosen) for (const w of skill.warnings) out.warn(`${skill.id}: ${w}`);
    }

    const base: SkillPayload[] = chosen.map((f) => {
      const payload: SkillPayload = { name: f.id, files: f.files, origin: describeSource(src) };
      const fmName = readSkillMeta(f.files['SKILL.md']?.toString('utf8') ?? '', f.id).name;
      return fmName === f.id ? payload : renamePayload(payload, f.id);
    });
    const decisions = await resolveSkillConflicts(ctx, base);
    const payloads = applyPayloadDecisions(base, decisions);
    const origins = new Map<string, FoundSkill>();
    base.forEach((p, i) => {
      const d = decisions.get(p);
      const finalName = d && d !== 'skip' ? d.name : p.name;
      if (d !== 'skip') origins.set(finalName, chosen[i]!);
    });

    const plan = await planWithPrompts(ctx, { payloads });
    const lock = await readLock(ctx.root);
    const now = new Date().toISOString();
    for (const name of plan.written) {
      const found = origins.get(name);
      const payload = payloads.find((p) => p.name === name);
      if (!found || !payload) continue;
      lock.skills[name] = {
        source: src.raw,
        type: src.type,
        ...(src.type === 'github' ? { owner: src.owner, repo: src.repo, ref: src.ref, sha: opened.sha } : { localPath: src.path }),
        path: found.relDir,
        hash: hashFiles(payload.files),
        importedAt: lock.skills[name]?.importedAt ?? now,
        updatedAt: lock.skills[name] ? now : undefined,
      };
    }
    if (plan.written.length) await queueLockWrite(plan.cs, lock);

    const result = await reviewAndApply(ctx, plan, 'Import');
    if (result && plan.written.length) {
      const linked = (await detectLinkedTools(ctx.root)).map((t) => TOOLS[t].label);
      out.success(
        `Imported ${plan.written.map((n) => theme.code(n)).join(', ')}${linked.length ? ` for ${linked.join(', ')}` : ''}. Track upstream changes with ${theme.code('asm update')}.`,
      );
    }
  } finally {
    await opened.cleanup();
    if (!nested) out.outro('Done.');
  }
}
