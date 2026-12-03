import fs from 'node:fs/promises';
import path from 'node:path';
import { SKILLS_DIR, TEMPLATES_DIR } from './constants.js';
import { readTree, type FileMap } from './fs-safe.js';
import { readSkillMeta, type SkillMeta } from './skill-format.js';

export interface SkillInfo extends SkillMeta {
  /** Folder name, which is the canonical skill id. */
  id: string;
  dir: string;
}

export interface SkillPayload {
  name: string;
  files: FileMap;
  origin: string;
  /** Replace an installed skill with the same name (its old copy goes to backup). */
  overwrite?: boolean;
}

async function scanSkillDirs(base: string): Promise<SkillInfo[]> {
  let entries: import('node:fs').Dirent[];
  try {
    entries = await fs.readdir(base, { withFileTypes: true });
  } catch {
    return [];
  }
  const skills: SkillInfo[] = [];
  for (const entry of entries) {
    if (!entry.isDirectory() && !entry.isSymbolicLink()) continue;
    const dir = path.join(base, entry.name);
    let md: string;
    try {
      md = await fs.readFile(path.join(dir, 'SKILL.md'), 'utf8');
    } catch {
      continue;
    }
    skills.push({ ...readSkillMeta(md, entry.name), id: entry.name, dir });
  }
  return skills.sort((a, b) => a.id.localeCompare(b.id));
}

export function bundledSkillsDir(): string {
  return path.join(TEMPLATES_DIR, 'skills');
}

export async function loadCatalog(): Promise<SkillInfo[]> {
  return scanSkillDirs(bundledSkillsDir());
}

export async function loadInstalled(root: string): Promise<SkillInfo[]> {
  return scanSkillDirs(path.join(root, SKILLS_DIR));
}

export async function catalogPayloads(names: string[]): Promise<SkillPayload[]> {
  const catalog = await loadCatalog();
  const unknown = names.filter((n) => !catalog.some((s) => s.id === n));
  if (unknown.length) {
    throw new Error(`Unknown skill(s): ${unknown.join(', ')}. Run \`asm list\` to see the catalog.`);
  }
  return Promise.all(
    names.map(async (name) => {
      const skill = catalog.find((s) => s.id === name)!;
      return { name, files: await readTree(skill.dir), origin: 'bundled' };
    }),
  );
}
