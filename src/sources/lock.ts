import path from 'node:path';
import type { ChangeSet } from '../changes.js';
import { LOCK_FILE } from '../constants.js';
import { readText } from '../fs-safe.js';

export interface LockEntry {
  /** The source string as the user typed it, e.g. `blader/humanizer` or `./skills/x`. */
  source: string;
  type: 'github' | 'local';
  owner?: string;
  repo?: string;
  /** Branch, tag or commit requested (undefined = default branch). */
  ref?: string;
  /** Commit the files came from, when known. */
  sha?: string;
  /** Folder of the skill inside the source, posix, '' for the source root. */
  path: string;
  /** Local folder for `local` sources (absolute). */
  localPath?: string;
  /** Hash of the installed files, used to detect upstream changes and local edits. */
  hash: string;
  importedAt: string;
  updatedAt?: string;
}

export interface LockFile {
  version: 1;
  skills: Record<string, LockEntry>;
}

export async function readLock(root: string): Promise<LockFile> {
  const raw = await readText(path.join(root, LOCK_FILE));
  if (!raw) return { version: 1, skills: {} };
  try {
    const data = JSON.parse(raw);
    return { version: 1, skills: data && typeof data.skills === 'object' ? data.skills : {} };
  } catch {
    return { version: 1, skills: {} };
  }
}

export async function queueLockWrite(cs: ChangeSet, lock: LockFile): Promise<void> {
  const sorted: LockFile = {
    version: 1,
    skills: Object.fromEntries(Object.entries(lock.skills).sort(([a], [b]) => a.localeCompare(b))),
  };
  await cs.write(LOCK_FILE, `${JSON.stringify(sorted, null, 2)}\n`);
}
