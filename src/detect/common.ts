import fs from 'node:fs/promises';
import path from 'node:path';
import type { SkillPayload } from '../catalog.js';
import { pathKind, readText, readTree, toPosix } from '../fs-safe.js';
import { buildSkillMd, deriveDescription, splitFrontmatter, toSkillName } from '../skill-format.js';
import type { ToolId } from '../tools.js';

export interface DetectedItem {
  id: string;
  tool: ToolId;
  label: string;
  hint: string;
  /** Where it was found, relative to the project root. */
  source: string;
  skill?: SkillPayload;
  merge?: { title: string; body: string };
  /** Paths moved to the backup folder once the item is migrated. */
  backup: string[];
}

/** Every real (non-symlink) skill folder under `relDir`, moved into `.agents/skills` unchanged. */
export async function detectSkillFolders(root: string, relDir: string, tool: ToolId): Promise<DetectedItem[]> {
  const abs = path.join(root, relDir);
  if ((await pathKind(abs)) !== 'dir') return [];
  const items: DetectedItem[] = [];
  for (const entry of await fs.readdir(abs, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(abs, entry.name);
    const md = await readText(path.join(dir, 'SKILL.md'));
    if (md === null) continue;
    const rel = `${relDir}/${entry.name}`;
    items.push({
      id: `${tool}:skill:${rel}`,
      tool,
      label: entry.name,
      hint: `skill folder in ${relDir}`,
      source: rel,
      skill: { name: toSkillName(entry.name) || entry.name, files: await readTree(dir), origin: rel },
      backup: [rel],
    });
  }
  return items;
}

/** Markdown files (optionally recursive) with a given suffix, as posix paths relative to root. */
export async function findFiles(root: string, relDir: string, suffixes: string[], recursive = true): Promise<string[]> {
  const out: string[] = [];
  async function walk(absDir: string): Promise<void> {
    let entries: import('node:fs').Dirent[];
    try {
      entries = await fs.readdir(absDir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const abs = path.join(absDir, entry.name);
      if (entry.isDirectory() && recursive) await walk(abs);
      else if (entry.isFile() && suffixes.some((s) => entry.name.toLowerCase().endsWith(s))) {
        out.push(toPosix(path.relative(root, abs)));
      }
    }
  }
  if ((await pathKind(path.join(root, relDir))) === 'dir') await walk(path.join(root, relDir));
  return out.sort();
}

export function nameFromFile(relToBase: string, suffix: string): string {
  return toSkillName(relToBase.slice(0, relToBase.length - suffix.length).replace(/[\\/]/g, '-'));
}

/** Converts a single markdown instructions file (command, rule, prompt) into a SKILL.md payload. */
export async function convertFile(
  root: string,
  rel: string,
  opts: {
    tool: ToolId;
    name: string;
    kind: string;
    alwaysOn?: (data: Record<string, unknown>) => boolean;
    fallbackDescription?: (data: Record<string, unknown>) => string | undefined;
    keep?: string[];
  },
): Promise<DetectedItem | null> {
  const src = await readText(path.join(root, rel));
  if (src === null || !opts.name) return null;
  const { data, body } = splitFrontmatter(src);
  const scope = opts.fallbackDescription?.(data);
  const derived = deriveDescription(body);
  const description =
    (typeof data.description === 'string' && data.description.trim()) ||
    [scope, derived].filter(Boolean).join(' ') ||
    `${opts.kind} imported from ${rel}.`;
  const extra: Record<string, unknown> = {};
  for (const key of opts.keep ?? []) if (data[key] !== undefined) extra[key] = data[key];
  const alwaysOn = opts.alwaysOn?.(data) ?? false;
  const md = buildSkillMd({ name: opts.name, description, body, alwaysOn, importedFrom: rel, extra });
  return {
    id: `${opts.tool}:convert:${rel}`,
    tool: opts.tool,
    label: opts.name,
    hint: `${opts.kind}${alwaysOn ? ', always-on' : ''} from ${rel}`,
    source: rel,
    skill: { name: opts.name, files: { 'SKILL.md': Buffer.from(md) }, origin: rel },
    backup: [rel],
  };
}

const STUB_RE = /^\s*@AGENTS\.md\s*$/;

/** A top-level instructions file whose content is merged into AGENTS.md (outside the managed block). */
export async function detectInstructionsFile(
  root: string,
  rel: string,
  tool: ToolId,
  agentsContent: string | null,
): Promise<DetectedItem | null> {
  const abs = path.join(root, rel);
  if ((await pathKind(abs)) !== 'file') return null;
  const content = (await readText(abs)) ?? '';
  if (STUB_RE.test(content) || content.includes('ai-skill-master stub')) return null;
  const duplicate =
    !content.trim() ||
    (agentsContent !== null && content.replace(/\r\n/g, '\n').trim() === agentsContent.replace(/\r\n/g, '\n').trim());
  return {
    id: `${tool}:instructions:${rel}`,
    tool,
    label: rel,
    hint: duplicate ? 'same as AGENTS.md, will be replaced by a link' : 'merged into AGENTS.md',
    source: rel,
    merge: duplicate ? undefined : { title: `From ${rel}`, body: content },
    backup: [rel],
  };
}
