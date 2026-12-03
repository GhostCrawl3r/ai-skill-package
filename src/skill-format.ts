import YAML from 'yaml';
import { MAX_DESCRIPTION } from './constants.js';

export const NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const FRONTMATTER_RE = /^\uFEFF?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

export interface Parsed {
  data: Record<string, unknown>;
  body: string;
  hasFrontmatter: boolean;
  error?: string;
}

export function splitFrontmatter(src: string): Parsed {
  const match = FRONTMATTER_RE.exec(src);
  if (!match) return { data: {}, body: src.replace(/^\uFEFF/, ''), hasFrontmatter: false };
  const body = src.slice(match[0].length);
  try {
    const data = YAML.parse(match[1]!) ?? {};
    if (typeof data !== 'object' || Array.isArray(data)) {
      return { data: {}, body, hasFrontmatter: true, error: 'Frontmatter is not a key/value map.' };
    }
    return { data: data as Record<string, unknown>, body, hasFrontmatter: true };
  } catch (err) {
    return { data: {}, body, hasFrontmatter: true, error: `Invalid YAML frontmatter: ${(err as Error).message}` };
  }
}

export function stringifyFrontmatter(data: Record<string, unknown>, body: string): string {
  const clean = Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined));
  const yaml = YAML.stringify(clean, { lineWidth: 0 }).trimEnd();
  return `---\n${yaml}\n---\n\n${body.replace(/^\s+/, '').trimEnd()}\n`;
}

/**
 * Sets `metadata.always-on: "true"`, editing the frontmatter in place so the rest of it
 * (order, comments, quoting) is kept. Returns null when the frontmatter can't be edited.
 */
export function withAlwaysOn(md: string): string | null {
  const match = FRONTMATTER_RE.exec(md);
  if (!match) return null;
  const doc = YAML.parseDocument(match[1]!);
  if (doc.errors.length) return null;
  try {
    doc.setIn(['metadata', 'always-on'], 'true');
  } catch {
    return null;
  }
  const eol = match[0].includes('\r\n') ? '\r\n' : '\n';
  const yaml = doc.toString({ lineWidth: 0 }).trimEnd().replace(/\r?\n/g, eol);
  return `---${eol}${yaml}${eol}---${eol}${md.slice(match[0].length)}`;
}

export interface SkillMeta {
  name: string;
  description: string;
  category?: string;
  alwaysOn: boolean;
  isDefault: boolean;
}

function metadataOf(data: Record<string, unknown>): Record<string, unknown> {
  const m = data.metadata;
  return m && typeof m === 'object' && !Array.isArray(m) ? (m as Record<string, unknown>) : {};
}

export function readSkillMeta(md: string, fallbackName: string): SkillMeta {
  const { data } = splitFrontmatter(md);
  const meta = metadataOf(data);
  return {
    name: typeof data.name === 'string' && data.name.trim() ? data.name.trim() : fallbackName,
    description: typeof data.description === 'string' ? data.description.trim() : '',
    category: typeof meta.category === 'string' ? meta.category : undefined,
    alwaysOn: String(meta['always-on']) === 'true',
    isDefault: String(meta.default) === 'true',
  };
}

export interface Issue {
  level: 'error' | 'warn';
  message: string;
}

export function validateName(name: string): string | undefined {
  if (!name) return 'Name is required.';
  if (name.length > 64) return 'Name must be 64 characters or fewer.';
  if (!NAME_RE.test(name)) return 'Use lowercase letters, numbers and single hyphens (kebab-case).';
  return undefined;
}

export function validateSkill(md: string, dirName: string): Issue[] {
  const issues: Issue[] = [];
  const parsed = splitFrontmatter(md);
  if (!parsed.hasFrontmatter) {
    issues.push({ level: 'error', message: 'Missing YAML frontmatter (name and description).' });
    return issues;
  }
  if (parsed.error) {
    issues.push({ level: 'error', message: parsed.error });
    return issues;
  }
  const { data } = parsed;
  if (typeof data.name !== 'string' || !data.name) {
    issues.push({ level: 'error', message: 'Frontmatter is missing `name`.' });
  } else {
    const nameError = validateName(data.name);
    if (nameError) issues.push({ level: 'error', message: `Invalid name "${data.name}": ${nameError}` });
    if (data.name !== dirName) {
      issues.push({ level: 'warn', message: `Name "${data.name}" does not match its folder "${dirName}".` });
    }
  }
  if (typeof data.description !== 'string' || !data.description.trim()) {
    issues.push({ level: 'error', message: 'Frontmatter is missing `description`.' });
  } else if (data.description.length > MAX_DESCRIPTION) {
    issues.push({
      level: 'warn',
      message: `Description is ${data.description.length} characters; keep it to ${MAX_DESCRIPTION} or fewer because tools send it with every request.`,
    });
  }
  if (!parsed.body.trim()) issues.push({ level: 'warn', message: 'Skill body is empty.' });
  return issues;
}

export function toSkillName(input: string): string {
  return input
    .replace(/([a-z0-9])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64)
    .replace(/-+$/g, '');
}

export function truncate(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const cut = flat.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).replace(/[\s,;:.-]+$/, '')}…`;
}

/** First meaningful prose line of a markdown body, used when a file has no description. */
export function deriveDescription(body: string): string {
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('```') || line.startsWith('<!--') || line === '---') continue;
    const text = line.replace(/^#+\s*/, '').replace(/^[-*>]\s+/, '').replace(/[*_`]/g, '').trim();
    if (text) return truncate(text, MAX_DESCRIPTION);
  }
  return '';
}

/** Builds a SKILL.md from converted content (commands, rules, prompts). */
export function buildSkillMd(opts: {
  name: string;
  description: string;
  body: string;
  alwaysOn?: boolean;
  importedFrom?: string;
  extra?: Record<string, unknown>;
}): string {
  const metadata: Record<string, string> = {};
  if (opts.alwaysOn) metadata['always-on'] = 'true';
  if (opts.importedFrom) metadata['imported-from'] = opts.importedFrom;
  return stringifyFrontmatter(
    {
      name: opts.name,
      description: truncate(opts.description || `Instructions for ${opts.name}.`, MAX_DESCRIPTION),
      ...opts.extra,
      metadata: Object.keys(metadata).length ? metadata : undefined,
    },
    opts.body,
  );
}
