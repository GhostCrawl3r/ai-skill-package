import fs from 'node:fs/promises';
import path from 'node:path';
import { pathKind, readText, readTree, toPosix, type FileMap } from '../fs-safe.js';
import { readSkillMeta, toSkillName, validateName, type SkillMeta } from '../skill-format.js';

export interface FoundSkill extends SkillMeta {
  /** Install name (folder name under .agents/skills). */
  id: string;
  /** Folder inside the source, posix, '' for the root. */
  relDir: string;
  files: FileMap;
  plugin?: string;
  warnings: string[];
}

const SKIP = new Set(['.git', 'node_modules', 'dist', 'build']);
const MAX_DEPTH = 6;
const SCRIPT_EXT = /\.(sh|bash|zsh|ps1|psm1|bat|cmd|exe|dll|py|rb|pl|js|mjs|cjs|ts|php|jar|bin)$/i;

/** Plugin folders listed in a Claude plugin marketplace, used to label skills with their plugin. */
async function marketplacePlugins(root: string): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  const raw = await readText(path.join(root, '.claude-plugin', 'marketplace.json'));
  if (!raw) return out;
  try {
    const data = JSON.parse(raw) as { plugins?: { name?: string; source?: unknown }[] };
    for (const plugin of data.plugins ?? []) {
      if (typeof plugin.name === 'string' && typeof plugin.source === 'string') {
        out.set(toPosix(path.posix.normalize(plugin.source.replace(/^\.\//, ''))).replace(/^\.$/, ''), plugin.name);
      }
    }
  } catch {
    // not a valid marketplace file; ignore
  }
  return out;
}

export function safetyWarnings(files: FileMap): string[] {
  const warnings: string[] = [];
  const scripts = Object.keys(files).filter((f) => SCRIPT_EXT.test(f) || f.startsWith('scripts/'));
  if (scripts.length) {
    warnings.push(`Contains ${scripts.length} script/executable file(s): ${scripts.slice(0, 5).join(', ')}${scripts.length > 5 ? ', …' : ''}. Review them before letting an agent run them.`);
  }
  return warnings;
}

/** Finds every folder with a SKILL.md under `root` (or under `subpath` when given). */
export async function discoverSkills(root: string, subpath?: string, fallbackName?: string): Promise<FoundSkill[]> {
  const base = subpath ? path.join(root, subpath) : root;
  if ((await pathKind(base)) !== 'dir') throw new Error(`Path not found in source: ${subpath ?? '.'}`);
  const plugins = await marketplacePlugins(root);
  const dirs: string[] = [];

  async function walk(abs: string, depth: number): Promise<void> {
    const entries = await fs.readdir(abs, { withFileTypes: true });
    if (entries.some((e) => e.isFile() && e.name === 'SKILL.md')) {
      dirs.push(abs);
      return;
    }
    if (depth >= MAX_DEPTH) return;
    for (const e of entries) {
      if (e.isDirectory() && !SKIP.has(e.name)) await walk(path.join(abs, e.name), depth + 1);
    }
  }
  await walk(base, 0);

  const found: FoundSkill[] = [];
  const seen = new Set<string>();
  for (const abs of dirs.sort((a, b) => a.length - b.length || a.localeCompare(b))) {
    const relDir = toPosix(path.relative(root, abs));
    const md = (await readText(path.join(abs, 'SKILL.md'))) ?? '';
    const folder = relDir ? path.posix.basename(relDir) : fallbackName ?? 'skill';
    const meta = readSkillMeta(md, folder);
    const preferred = relDir ? folder : meta.name;
    const id = validateName(preferred) ? toSkillName(preferred) || toSkillName(folder) : preferred;
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const files = await readTree(abs);
    const plugin = [...plugins.entries()].find(([dir]) => dir === '' || relDir === dir || relDir.startsWith(`${dir}/`))?.[1];
    found.push({ ...meta, id, relDir, files, plugin, warnings: safetyWarnings(files) });
  }
  return found;
}
