import path from 'node:path';
import { pathKind } from '../fs-safe.js';
import { fetchGitHub } from './github.js';
import type { Source } from './parse.js';

export interface OpenedSource {
  /** Folder to search for skills (repo root or local folder). */
  dir: string;
  subpath?: string;
  sha?: string;
  skipped: string[];
  fallbackName: string;
  cleanup: () => Promise<void>;
}

export async function openSource(src: Source): Promise<OpenedSource> {
  if (src.type === 'local') {
    if ((await pathKind(src.path)) !== 'dir') throw new Error(`Folder not found: ${src.path}`);
    return { dir: src.path, skipped: [], fallbackName: path.basename(src.path), cleanup: async () => {} };
  }
  const fetched = await fetchGitHub(src);
  return {
    dir: fetched.dir,
    subpath: src.subpath,
    sha: fetched.sha,
    skipped: fetched.skipped,
    fallbackName: src.subpath ? path.posix.basename(src.subpath) : src.repo,
    cleanup: fetched.cleanup,
  };
}
