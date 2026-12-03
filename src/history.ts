import fs from 'node:fs/promises';
import path from 'node:path';
import { PKG_NAME, TEMPLATES_DIR } from './constants.js';
import { netDeps } from './sources/github.js';

/** Hash of each released version of a bundled skill -> the first package version that shipped it. */
export interface SkillHistory {
  skills: Record<string, Record<string, string>>;
}

export const historyDeps = {
  load: async (): Promise<unknown> => JSON.parse(await fs.readFile(path.join(TEMPLATES_DIR, 'skills-history.json'), 'utf8')),
};

export async function loadHistory(): Promise<SkillHistory> {
  try {
    const data = (await historyDeps.load()) as Partial<SkillHistory> | null;
    return { skills: data && typeof data.skills === 'object' ? data.skills : {} };
  } catch {
    return { skills: {} };
  }
}

/** The package version an installed copy came from, or undefined if it matches no release (edited). */
export function releasedVersion(history: SkillHistory, id: string, hash: string): string | undefined {
  return history.skills[id]?.[hash];
}

/** The first package version that shipped this skill. */
export function introducedIn(history: SkillHistory, id: string): string | undefined {
  const versions = Object.values(history.skills[id] ?? {});
  return versions.length ? versions.reduce((a, b) => (compareVersions(a, b) <= 0 ? a : b)) : undefined;
}

export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => v.replace(/^v/, '').split(/[.-]/).map((x) => (/^\d+$/.test(x) ? Number(x) : x));
  const pa = parse(a);
  const pb = parse(b);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const x = pa[i];
    const y = pb[i];
    if (x === y) continue;
    // A pre-release (1.2.0-beta) sorts before its release (1.2.0).
    if (x === undefined) return typeof y === 'string' ? 1 : -1;
    if (y === undefined) return typeof x === 'string' ? -1 : 1;
    if (typeof x !== typeof y) return typeof x === 'number' ? 1 : -1;
    return x < y ? -1 : 1;
  }
  return 0;
}

/** Latest published version on npm, or null when offline or the registry can't be reached. */
export async function latestPublishedVersion(timeoutMs = 4000): Promise<string | null> {
  try {
    const res = await netDeps.fetch(`https://registry.npmjs.org/${PKG_NAME}/latest`, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { version?: unknown };
    return typeof data.version === 'string' ? data.version : null;
  } catch {
    return null;
  }
}
