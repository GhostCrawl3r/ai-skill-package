import { existsSync } from 'node:fs';
import path from 'node:path';
import { analyzeAgentsMd, extractManagedBlock, hasManagedBlock, renderManagedBlock } from '../agents-md.js';
import { loadInstalled } from '../catalog.js';
import { AGENTS_MD, SKILLS_DIR } from '../constants.js';
import { makeCtx, type GlobalOptions } from '../context.js';
import { planWithPrompts, reviewAndApply } from '../flow.js';
import { unflaggedRules } from '../setup.js';
import { hashFiles, pathKind, readText, readTree } from '../fs-safe.js';
import { detectLinkedTools, inspectLink, type LinkState } from '../links.js';
import { validateSkill } from '../skill-format.js';
import { queueLockWrite, readLock } from '../sources/lock.js';
import { TOOL_IDS, TOOLS, type ToolId } from '../tools.js';
import { out } from '../ui/output.js';
import { theme } from '../ui/theme.js';

type Level = 'ok' | 'info' | 'warn' | 'error';

export interface Finding {
  level: Level;
  area: string;
  message: string;
  fixable?: boolean;
}

export interface DoctorReport {
  findings: Finding[];
  toolsToRepair: ToolId[];
  staleLockEntries: string[];
}

const ICON: Record<Level, (s: string) => string> = {
  ok: (s) => theme.ok(`✔ ${s}`),
  info: (s) => theme.accent(`ℹ ${s}`),
  warn: (s) => theme.warn(`▲ ${s}`),
  error: (s) => theme.err(`✖ ${s}`),
};

export async function diagnose(root: string): Promise<DoctorReport> {
  const findings: Finding[] = [];
  const toolsToRepair: ToolId[] = [];
  const add = (level: Level, area: string, message: string, fixable = false) => findings.push({ level, area, message, fixable });

  const agentsKind = await pathKind(path.join(root, AGENTS_MD));
  const agents = agentsKind === 'missing' ? null : await readText(path.join(root, AGENTS_MD));
  const installed = await loadInstalled(root);
  const linked = await detectLinkedTools(root);

  if (agents === null) add('error', 'AGENTS.md', 'AGENTS.md is missing. Run `asm init`.', true);
  else if (!hasManagedBlock(agents)) add('warn', 'AGENTS.md', 'No ai-skill-master block, so agents do not know which skills exist.', true);
  else {
    const expected = renderManagedBlock(installed, linked);
    const current = extractManagedBlock(agents.replace(/\r\n/g, '\n'));
    if (current !== expected) add('warn', 'AGENTS.md', 'The skills list in AGENTS.md is out of date.', true);
    else add('ok', 'AGENTS.md', 'AGENTS.md lists every installed skill.');
  }
  if (agents !== null) {
    const analysis = analyzeAgentsMd(agents);
    for (const heading of analysis.overlapping) {
      add('warn', 'AGENTS.md', `Your "## ${heading}" section repeats what the generated block lists, so agents see it twice.`, true);
    }
    for (const id of unflaggedRules(analysis, new Map(installed.map((s) => [s.id, s])))) {
      add('warn', `skill ${id}`, 'AGENTS.md lists it as an always-on rule, but its SKILL.md has no `metadata.always-on: "true"`, so the generated list treats it as on-demand.', true);
    }
  }

  if (!existsSync(path.join(root, SKILLS_DIR))) add('error', 'skills', `${SKILLS_DIR} does not exist. Run \`asm init\`.`);

  for (const id of TOOL_IDS) {
    const specs = TOOLS[id].links;
    if (!specs.length) continue;
    const states = await Promise.all(specs.map(async (s) => ({ spec: s, state: await inspectLink(root, s) })));
    const good = (st: LinkState) => st === 'ok' || st === 'stub';
    if (states.every((s) => s.state === 'missing')) {
      add('info', TOOLS[id].label, `Not linked. Run \`asm link --tools ${id}\` to enable it.`);
      continue;
    }
    if (states.every((s) => good(s.state))) {
      const stubs = states.filter((s) => s.state === 'stub').map((s) => s.spec.path);
      add('ok', TOOLS[id].label, `Linked${stubs.length ? ` (stub: ${stubs.join(', ')}; enable Developer Mode for real symlinks)` : ''}.`);
      continue;
    }
    let repairable = false;
    for (const { spec, state } of states) {
      if (good(state)) continue;
      if (state === 'conflict-file' || state === 'conflict-dir') {
        add('warn', TOOLS[id].label, `${spec.path} is a real ${state === 'conflict-dir' ? 'folder' : 'file'}, not a link. Run \`asm import --local\` or \`asm link --force\`.`);
      } else {
        repairable = true;
        add('error', TOOLS[id].label, `${spec.path} is ${state === 'missing' ? 'missing' : state === 'broken-link' ? 'a broken link' : 'linked to the wrong place'}.`, true);
      }
    }
    if (repairable) toolsToRepair.push(id);
  }

  const names = new Map<string, string[]>();
  for (const skill of installed) {
    const md = (await readText(path.join(skill.dir, 'SKILL.md'))) ?? '';
    for (const issue of validateSkill(md, skill.id)) add(issue.level, `skill ${skill.id}`, issue.message);
    names.set(skill.name, [...(names.get(skill.name) ?? []), skill.id]);
  }
  for (const [name, dirs] of names) if (dirs.length > 1) add('warn', 'skills', `Several folders use the name "${name}": ${dirs.join(', ')}.`);
  if (installed.length) add('ok', 'skills', `${installed.length} skill(s) installed.`);

  const lock = await readLock(root);
  const staleLockEntries: string[] = [];
  for (const [name, entry] of Object.entries(lock.skills)) {
    const dir = path.join(root, SKILLS_DIR, name);
    if ((await pathKind(dir)) !== 'dir') {
      staleLockEntries.push(name);
      add('warn', 'lock', `${name} is in skills-lock.json but not installed.`, true);
    } else if (hashFiles(await readTree(dir)) !== entry.hash) {
      add('info', `skill ${name}`, `Edited locally since it was imported from ${entry.source}; \`asm update\` would replace the edits.`);
    }
  }

  return { findings, toolsToRepair, staleLockEntries };
}

export async function doctorCommand(opts: GlobalOptions & { fix?: boolean }, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Doctor');
  let report = await diagnose(ctx.root);
  const format = (f: Finding) => ICON[f.level](`${theme.bold(f.area)}: ${f.message}`);
  out.note(report.findings.map(format).join('\n'), 'Checks');
  const fixable = report.findings.some((f) => f.fixable);
  let fixed = false;

  if (opts.fix && fixable) {
    const plan = await planWithPrompts(ctx, { linkTools: report.toolsToRepair });
    if (report.staleLockEntries.length) {
      const lock = await readLock(ctx.root);
      for (const name of report.staleLockEntries) delete lock.skills[name];
      await queueLockWrite(plan.cs, lock);
    }
    if (await reviewAndApply(ctx, plan, 'Fixes')) {
      fixed = true;
      report = await diagnose(ctx.root);
      const remaining = report.findings.filter((f) => f.level === 'warn' || f.level === 'error');
      if (remaining.length) out.note(remaining.map(format).join('\n'), 'Still needs attention');
    }
  } else if (fixable) {
    out.info(`Some issues can be fixed automatically: run ${theme.code('asm doctor --fix')}.`);
  }

  const errors = report.findings.filter((f) => f.level === 'error').length;
  const warns = report.findings.filter((f) => f.level === 'warn').length;
  const summary = errors || warns ? `${errors} error(s), ${warns} warning(s)${fixed ? ' remaining' : ''}.` : fixed ? 'Fixed. All good.' : 'All good.';
  if (!nested) out.outro(summary);
  if (errors && !(opts.fix && ctx.dryRun)) process.exitCode = 1;
}
