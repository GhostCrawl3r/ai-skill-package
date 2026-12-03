import { catalogPayloads, loadCatalog, loadInstalled } from '../catalog.js';
import { makeCtx, parseList, type Ctx, type GlobalOptions } from '../context.js';
import { detectExisting, summarizeDetected, type DetectedItem } from '../detect/index.js';
import { applyDecisions, applyPayloadDecisions, resolveSkillConflicts, runSetup } from '../flow.js';
import { truncate } from '../skill-format.js';
import { parseTools, TOOL_IDS, TOOLS, type ToolId } from '../tools.js';
import { out } from '../ui/output.js';
import { groupMultiselect, multiselect } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';

export interface InitOptions extends GlobalOptions {
  all?: boolean;
  skills?: string;
  tools?: string;
  migrate?: boolean;
}

export async function pickMigrations(ctx: Ctx, detected: DetectedItem[]): Promise<DetectedItem[]> {
  if (!detected.length) return [];
  out.info(`Found an existing setup: ${theme.bold(summarizeDetected(detected))}`);
  if (!ctx.interactive) return detected;
  const options: Record<string, { value: string; label: string; hint: string }[]> = {};
  for (const item of detected) {
    const group = TOOLS[item.tool].label;
    (options[group] ??= []).push({ value: item.id, label: item.label, hint: item.hint });
  }
  const ids = await groupMultiselect<string>({
    message: 'Bring these into .agents? Originals are moved to .ai-skill-master/backup, never deleted.',
    options,
    initialValues: detected.map((d) => d.id),
    required: false,
  });
  return detected.filter((d) => ids.includes(d.id));
}

async function pickSkills(ctx: Ctx, opts: InitOptions): Promise<string[]> {
  const catalog = await loadCatalog();
  const explicit = parseList(opts.skills);
  if (explicit) return explicit.length === 1 && explicit[0] === 'all' ? catalog.map((s) => s.id) : explicit;
  if (opts.all) return catalog.map((s) => s.id);
  const installed = new Set((await loadInstalled(ctx.root)).map((s) => s.id));
  const defaults = catalog.filter((s) => s.isDefault && !installed.has(s.id)).map((s) => s.id);
  if (!ctx.interactive) return defaults;
  return multiselect<string>({
    message: 'Which starter skills do you want? (space to toggle, enter to confirm)',
    options: catalog.map((s) => ({
      value: s.id,
      label: s.alwaysOn ? `${s.id} ${theme.dim('[always-on]')}` : s.id,
      hint: installed.has(s.id) ? 'installed' : truncate(s.description, 70),
    })),
    initialValues: defaults,
    required: false,
    maxItems: 12,
  });
}

export async function pickTools(ctx: Ctx, flag: string | undefined, all: boolean | undefined, initial?: ToolId[]): Promise<ToolId[]> {
  const parsed = parseTools(flag);
  if (parsed) return parsed;
  if (all || !ctx.interactive) return [...TOOL_IDS];
  return multiselect<ToolId>({
    message: 'Which AI tools should read AGENTS.md and .agents/skills?',
    options: TOOL_IDS.map((id) => ({ value: id, label: TOOLS[id].label, hint: TOOLS[id].reads })),
    initialValues: initial ?? [...TOOL_IDS],
    required: false,
  });
}

export async function initCommand(opts: InitOptions, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Set up this project');

  const tools = await pickTools(ctx, opts.tools, opts.all);
  const detected = opts.migrate === false ? [] : await detectExisting(ctx.root);
  // Moving a tool's files without linking that tool would leave it with nothing to read.
  const relevant = detected.filter((d) => tools.includes(d.tool));
  const leftOut = detected.length - relevant.length;
  if (leftOut) out.info(`Leaving ${leftOut} file(s) from tools you didn't select in place.`);
  let migrate = await pickMigrations(ctx, relevant);
  const skillNames = await pickSkills(ctx, opts);

  let payloads = await catalogPayloads(skillNames);
  const decisions = await resolveSkillConflicts(ctx, [...payloads, ...migrate.flatMap((m) => (m.skill ? [m.skill] : []))]);
  payloads = applyPayloadDecisions(payloads, decisions);
  migrate = applyDecisions(migrate, decisions);

  const { plan, result } = await runSetup(ctx, { payloads, migrate, linkTools: tools }, 'Project setup');
  if (!result) return;

  const lines = [
    `${theme.ok('✔')} ${plan.written.length} skill(s) installed in ${theme.code('.agents/skills')}`,
    `${theme.ok('✔')} ${theme.code('AGENTS.md')} is the single source of truth`,
    '',
    theme.bold('Next steps'),
    `  1. Describe your project in the ${theme.code('## Project')} section of AGENTS.md`,
    `  2. Create your own skill: ${theme.code('npx ai-skill-master new')}`,
    `  3. Import more: ${theme.code('npx ai-skill-master import <owner/repo>')}`,
    '',
    ...tools.map((t) => `  ${theme.accent(TOOLS[t].label)}: ${TOOLS[t].tryIt}`),
  ];
  out.box(lines.join('\n'), ' Ready ');
  if (!nested) out.outro('Happy prompting.');
}
