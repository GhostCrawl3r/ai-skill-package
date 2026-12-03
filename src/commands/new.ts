import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { loadInstalled } from '../catalog.js';
import { MAX_DESCRIPTION, SKILLS_DIR } from '../constants.js';
import { makeCtx, parseList, type GlobalOptions } from '../context.js';
import { runSetup } from '../flow.js';
import type { FileMap } from '../fs-safe.js';
import { detectLinkedTools } from '../links.js';
import { scaffoldSkill, SECTIONS, SKILL_KINDS, type SectionId, type SkillKind } from '../scaffold.js';
import { toSkillName, validateName, validateSkill } from '../skill-format.js';
import { TOOLS } from '../tools.js';
import { out } from '../ui/output.js';
import { countedText, multiselect, select, text } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';

export interface NewOptions extends GlobalOptions {
  description?: string;
  kind?: string;
  sections?: string;
  category?: string;
}

function editorCommand(): string {
  return process.env.VISUAL || process.env.EDITOR || (process.platform === 'win32' ? 'notepad' : 'vi');
}

async function editInEditor(md: string, name: string): Promise<string> {
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-skill-master-new-'));
  const file = path.join(tmp, `${name}.SKILL.md`);
  await fs.writeFile(file, md);
  const editor = editorCommand();
  out.info(`Opening ${theme.code(editor)}. Save and close the file to continue.`);
  const res = spawnSync(`${editor} "${file}"`, { stdio: 'inherit', shell: true });
  if (res.error) out.warn(`Could not start the editor: ${res.error.message}. Set $EDITOR (for example "code --wait").`);
  const edited = await fs.readFile(file, 'utf8');
  await fs.rm(tmp, { recursive: true, force: true });
  return edited;
}

export async function newCommand(nameArg: string | undefined, opts: NewOptions, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Create a new skill');
  const taken = new Set((await loadInstalled(ctx.root)).map((s) => s.id));
  const nameError = (v: string) => validateName(v) ?? (taken.has(v) ? `A skill named "${v}" already exists.` : undefined);

  let name = nameArg ? toSkillName(nameArg) : '';
  if (!name || nameError(name)) {
    if (!ctx.interactive) throw new Error(nameArg ? `${nameError(name)}` : 'Give the skill a name: `asm new my-skill --description "..."`.');
    if (nameArg) out.warn(nameError(name)!);
    name = await text({
      message: 'Skill name (kebab-case, this is also the slash command)',
      placeholder: 'release-notes',
      initialValue: name || undefined,
      validate: (v) => nameError(v ?? ''),
    });
  }

  let description = opts.description?.trim() ?? '';
  if (!description) {
    if (!ctx.interactive) throw new Error('Add a description: --description "Use when ...".');
    description = await countedText({
      message: 'Description',
      placeholder: 'Use when the user asks to ... Produces ...',
      hint: 'Say what it does and when to use it. Agents pick skills from this line alone.',
      validate: (v) => (!v.trim() ? 'A description is required.' : undefined),
    });
  }
  if (description.length > MAX_DESCRIPTION) out.warn(`Description is ${description.length} characters; ${MAX_DESCRIPTION} or fewer keeps every request cheaper.`);

  let kind = opts.kind as SkillKind | undefined;
  if (kind && !(kind in SKILL_KINDS)) throw new Error(`Unknown kind "${kind}". Use: ${Object.keys(SKILL_KINDS).join(', ')}.`);
  if (!kind) {
    kind = ctx.interactive
      ? await select<SkillKind>({
          message: 'What kind of skill?',
          options: (Object.keys(SKILL_KINDS) as SkillKind[]).map((k) => ({ value: k, label: SKILL_KINDS[k].label, hint: SKILL_KINDS[k].hint })),
        })
      : 'basic';
  }

  let sections = parseList(opts.sections) as SectionId[] | undefined;
  const unknown = sections?.filter((s) => !(s in SECTIONS)) ?? [];
  if (unknown.length) throw new Error(`Unknown section(s): ${unknown.join(', ')}. Use: ${Object.keys(SECTIONS).join(', ')}.`);
  if (!sections) {
    sections = ctx.interactive
      ? await multiselect<SectionId>({
          message: 'Optional sections',
          options: (Object.keys(SECTIONS) as SectionId[]).map((s) => ({ value: s, label: SECTIONS[s].label, hint: SECTIONS[s].hint })),
          initialValues: ['when-not', 'verify'],
          required: false,
        })
      : [];
  }

  let files: FileMap = await scaffoldSkill({ name, description, kind, sections, category: opts.category });

  if (ctx.interactive) {
    for (;;) {
      const md = files['SKILL.md']!.toString('utf8');
      out.note(md.trimEnd(), `.agents/skills/${name}/SKILL.md`);
      for (const issue of validateSkill(md, name)) (issue.level === 'error' ? out.error : out.warn)(issue.message);
      const action = await select<'write' | 'edit' | 'cancel'>({
        message: 'Looks good?',
        options: [
          { value: 'write', label: 'Write it', hint: `.agents/skills/${name}/` },
          { value: 'edit', label: 'Edit first', hint: `opens ${editorCommand()}` },
          { value: 'cancel', label: 'Cancel' },
        ],
      });
      if (action === 'cancel') {
        out.info('No skill created.');
        return;
      }
      if (action === 'write') break;
      files = { ...files, 'SKILL.md': Buffer.from(await editInEditor(md, name)) };
    }
  }

  const { result } = await runSetup(ctx, { payloads: [{ name, files, origin: 'asm new' }] }, 'New skill');
  if (!result) return;

  const linked = (await detectLinkedTools(ctx.root)).map((t) => TOOLS[t].label);
  const rel = `${SKILLS_DIR}/${name}/SKILL.md`;
  out.box(
    [
      `${theme.ok('✔')} Created ${theme.code(rel)}`,
      kind === 'rule' ? `${theme.ok('✔')} Listed under Always-on rules in AGENTS.md` : `${theme.ok('✔')} Listed in AGENTS.md`,
      '',
      `Fill in the ${theme.dim('<!-- comments -->')} with your instructions.`,
      linked.length ? `Already visible to: ${linked.join(', ')}.` : `Run ${theme.code('asm link')} so your AI tools can see it.`,
      kind === 'rule' ? '' : `Invoke it with ${theme.code(`/${name}`)} or "use the ${name} skill".`,
    ]
      .filter((l, i, a) => l || a[i - 1])
      .join('\n'),
    ' Skill created ',
  );
  if (!nested && existsSync(path.join(ctx.root, rel))) out.outro('Done.');
}
