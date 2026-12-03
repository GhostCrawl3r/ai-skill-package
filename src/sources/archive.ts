import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import * as tar from 'tar';
import { MAX_ARCHIVE_BYTES, MAX_FILE_BYTES } from '../constants.js';

export class UnsafeArchiveError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsafeArchiveError';
  }
}

export interface GuardLimits {
  maxFileBytes: number;
  maxTotalBytes: number;
}

export interface ArchiveGuard {
  /** Returns true to extract the entry, false to skip it. Throws on entries that look malicious. */
  check(entryPath: string, type: string, size: number): boolean;
  skipped: string[];
}

/** Path components after GitHub's `<repo>-<sha>/` top folder is stripped. */
function stripTop(entryPath: string): string {
  const parts = entryPath.replace(/\\/g, '/').split('/');
  return parts.slice(1).join('/');
}

export function createArchiveGuard(limits: GuardLimits = { maxFileBytes: MAX_FILE_BYTES, maxTotalBytes: MAX_ARCHIVE_BYTES }): ArchiveGuard {
  let total = 0;
  const skipped: string[] = [];
  return {
    skipped,
    check(entryPath, type, size) {
      const normalized = entryPath.replace(/\\/g, '/');
      if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized) || normalized.split('/').includes('..')) {
        throw new UnsafeArchiveError(`Archive entry "${entryPath}" tries to write outside the extraction folder.`);
      }
      if (normalized.includes('\0')) throw new UnsafeArchiveError(`Archive entry "${entryPath}" has a NUL byte in its name.`);
      const rel = stripTop(normalized);
      if (type === 'SymbolicLink' || type === 'Link') {
        skipped.push(`${rel} (link)`);
        return false;
      }
      if (type !== 'File' && type !== 'OldFile' && type !== 'ContiguousFile' && type !== 'Directory') {
        return false;
      }
      if (type !== 'Directory') {
        if (size > limits.maxFileBytes) {
          skipped.push(`${rel} (over ${Math.round(limits.maxFileBytes / 1024)} KB)`);
          return false;
        }
        total += size;
        if (total > limits.maxTotalBytes) {
          throw new UnsafeArchiveError(`Archive is larger than ${Math.round(limits.maxTotalBytes / 1024 / 1024)} MB once extracted.`);
        }
      }
      return true;
    },
  };
}

/** Extracts a GitHub-style .tar.gz (single top folder) into a new temp folder. */
export async function extractTarball(data: Buffer, guard = createArchiveGuard()): Promise<{ dir: string; skipped: string[]; cleanup: () => Promise<void> }> {
  if (data.byteLength > MAX_ARCHIVE_BYTES) {
    throw new UnsafeArchiveError(`Download is larger than ${Math.round(MAX_ARCHIVE_BYTES / 1024 / 1024)} MB.`);
  }
  const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'ai-skill-master-'));
  const cleanup = () => fs.rm(tmp, { recursive: true, force: true });
  const file = path.join(tmp, 'source.tar.gz');
  const dir = path.join(tmp, 'src');
  await fs.mkdir(dir);
  await fs.writeFile(file, data);
  let fatal: unknown;
  try {
    await tar.x({
      file,
      cwd: dir,
      strip: 1,
      strict: true,
      preservePaths: false,
      filter: (p, entry) => {
        if (fatal) return false;
        const e = entry as { type?: string; size?: number; isDirectory?: () => boolean };
        const type = e.type ?? (e.isDirectory?.() ? 'Directory' : 'File');
        try {
          return guard.check(p, type, e.size ?? 0);
        } catch (err) {
          fatal = err;
          return false;
        }
      },
    });
  } catch (err) {
    fatal ??= err;
  }
  if (fatal) {
    await cleanup();
    throw fatal;
  }
  return { dir, skipped: guard.skipped, cleanup };
}
