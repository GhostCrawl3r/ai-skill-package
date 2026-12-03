import fs from 'node:fs/promises';
import path from 'node:path';
import { TEMPLATES_DIR } from './constants.js';
import { readTree, type FileMap } from './fs-safe.js';

export const SKILL_KINDS = {
  basic: { label: 'Basic instruction skill', hint: 'rules or guidance the agent applies when relevant' },
  workflow: { label: 'Workflow', hint: 'numbered steps and a completion checklist' },
  rule: { label: 'Always-on rule', hint: 'listed in AGENTS.md so agents follow it on every task' },
  scripts: { label: 'Skill with scripts', hint: 'adds a scripts/ folder the skill tells the agent to run' },
} as const;

export type SkillKind = keyof typeof SKILL_KINDS;

export const SECTIONS = {
  examples: { label: 'Examples', hint: 'input and expected output' },
  'when-not': { label: 'When not to use', hint: 'stops the skill firing on the wrong tasks' },
  io: { label: 'Inputs and outputs', hint: 'what the skill needs and produces' },
  verify: { label: 'Verification step', hint: 'how the agent checks its own work' },
} as const;

export type SectionId = keyof typeof SECTIONS;

export interface ScaffoldInput {
  name: string;
  description: string;
  kind: SkillKind;
  sections: SectionId[];
  category?: string;
}

export function titleCase(name: string): string {
  return name
    .split('-')
    .filter(Boolean)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join(' ');
}

/** Minimal mustache: `{{var}}` and `{{#flag}}...{{/flag}}` blocks. */
export function renderTemplate(template: string, vars: Record<string, string>, flags: Record<string, boolean>): string {
  let out = template.replace(/\{\{#([\w-]+)\}\}\r?\n?([\s\S]*?)\{\{\/\1\}\}\r?\n?/g, (_, flag: string, inner: string) =>
    flags[flag] ? inner : '',
  );
  out = out.replace(/\{\{([\w-]+)\}\}/g, (match, key: string) => (key in vars ? vars[key]! : match));
  return out.replace(/\n{3,}/g, '\n\n');
}

function yamlString(value: string): string {
  return /^[\w][\w .,'()/-]*$/.test(value) && !/:\s/.test(value) ? value : JSON.stringify(value);
}

export async function scaffoldSkill(input: ScaffoldInput): Promise<FileMap> {
  const dir = path.join(TEMPLATES_DIR, 'new', input.kind);
  const raw = await readTree(dir);
  const vars = {
    name: input.name,
    title: titleCase(input.name),
    description: yamlString(input.description),
    category: input.category ?? (input.kind === 'rule' ? 'rules' : 'custom'),
  };
  const flags: Record<string, boolean> = Object.fromEntries(Object.keys(SECTIONS).map((s) => [s, input.sections.includes(s as SectionId)]));
  const files: FileMap = {};
  for (const [rel, buf] of Object.entries(raw)) {
    files[rel] = rel.endsWith('.md') ? Buffer.from(renderTemplate(buf.toString('utf8'), vars, flags)) : buf;
  }
  return files;
}

export async function listKinds(): Promise<SkillKind[]> {
  const entries = await fs.readdir(path.join(TEMPLATES_DIR, 'new'));
  return entries.filter((e): e is SkillKind => e in SKILL_KINDS);
}
