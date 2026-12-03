import { createHash } from 'node:crypto';
import { existsSync, realpathSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { BACKUP_DIR } from './constants.js';

export class OutsideRootError extends Error {
  constructor(target: string, root: string) {
    super(`Refusing to touch "${target}": it is outside the project root "${root}".`);
    this.name = 'OutsideRootError';
  }
}

const isWin = process.platform === 'win32';

function norm(p: string): string {
  const resolved = path.resolve(p);
  return isWin ? resolved.toLowerCase() : resolved;
}

export function isInside(root: string, target: string): boolean {
  const rel = path.relative(norm(root), norm(target));
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

/**
 * Resolves `rel` against `root` and guarantees the result stays inside it, both
 * lexically and after following any symlinks in already-existing ancestors.
 */
export function resolveInside(root: string, rel: string): string {
  const abs = path.resolve(root, rel);
  if (!isInside(root, abs)) throw new OutsideRootError(rel, root);

  let ancestor = path.dirname(abs);
  while (!existsSync(ancestor) && ancestor !== path.dirname(ancestor)) ancestor = path.dirname(ancestor);
  const realRoot = realpathSync(root);
  const realAncestor = realpathSync(ancestor);
  if (!isInside(realRoot, realAncestor)) throw new OutsideRootError(rel, root);
  return abs;
}

export type PathKind = 'missing' | 'file' | 'dir' | 'symlink';

export async function pathKind(abs: string): Promise<PathKind> {
  try {
    const st = await fs.lstat(abs);
    if (st.isSymbolicLink()) return 'symlink';
    return st.isDirectory() ? 'dir' : 'file';
  } catch {
    return 'missing';
  }
}

export async function readText(abs: string): Promise<string | null> {
  try {
    return await fs.readFile(abs, 'utf8');
  } catch {
    return null;
  }
}

export async function writeFileSafe(root: string, rel: string, data: string | Buffer): Promise<void> {
  const abs = resolveInside(root, rel);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  await fs.writeFile(abs, data);
}

export async function removeLink(abs: string): Promise<void> {
  try {
    await fs.unlink(abs);
  } catch {
    // Directory symlinks and junctions on Windows need rmdir.
    await fs.rmdir(abs);
  }
}

/** Moves a file or folder into `.ai-skill-master/backup/<stamp>/<rel>`. Returns the backup path. */
export async function moveToBackup(root: string, rel: string, stamp: string): Promise<string> {
  const src = resolveInside(root, rel);
  const backupRel = toPosix(path.join(BACKUP_DIR, stamp, rel));
  const dest = resolveInside(root, backupRel);
  await fs.mkdir(path.dirname(dest), { recursive: true });
  try {
    await fs.rename(src, dest);
  } catch {
    await fs.cp(src, dest, { recursive: true, verbatimSymlinks: true });
    await fs.rm(src, { recursive: true, force: true });
  }
  return backupRel;
}

export type FileMap = Record<string, Buffer>;

const SKIP_DIRS = new Set(['.git', 'node_modules']);

/** Reads every regular file under `dir` into memory, keyed by posix relative path. Symlinks are skipped. */
export async function readTree(dir: string): Promise<FileMap> {
  const out: FileMap = {};
  async function walk(current: string, prefix: string): Promise<void> {
    const entries = await fs.readdir(current, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue;
      const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
      const abs = path.join(current, entry.name);
      if (entry.isDirectory()) {
        if (!SKIP_DIRS.has(entry.name)) await walk(abs, rel);
      } else if (entry.isFile()) {
        out[rel] = await fs.readFile(abs);
      }
    }
  }
  await walk(dir, '');
  return out;
}

export function hashFiles(files: FileMap): string {
  const hash = createHash('sha256');
  for (const key of Object.keys(files).sort()) {
    hash.update(key);
    hash.update('\0');
    hash.update(normalizeEol(files[key]!));
    hash.update('\0');
  }
  return `sha256-${hash.digest('hex')}`;
}

/** Line-ending differences (git autocrlf on Windows) should not count as edits. */
function normalizeEol(buf: Buffer): Buffer {
  return buf.includes(13) ? Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n')) : buf;
}

export function toPosix(p: string): string {
  return p.split(path.sep).join('/');
}

export function timestamp(date = new Date()): string {
  return date.toISOString().replace(/[:.]/g, '-');
}
