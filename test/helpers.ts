import { existsSync, realpathSync } from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach } from 'vitest';
import { run } from '../src/main.js';
import { netDeps } from '../src/sources/github.js';

export const FIXTURES = fileURLToPath(new URL('./fixtures/', import.meta.url));

const created: string[] = [];

beforeEach(() => {
  netDeps.fetch = async (url) => {
    throw new Error(`Network access in tests must be mocked (tried ${url}).`);
  };
});

afterEach(async () => {
  while (created.length) await fs.rm(created.pop()!, { recursive: true, force: true });
  process.exitCode = 0;
});

export async function tmpDir(prefix = 'asm-test-'): Promise<string> {
  const dir = realpathSync(await fs.mkdtemp(path.join(os.tmpdir(), prefix)));
  created.push(dir);
  return dir;
}

/** A temp project, optionally seeded from `test/fixtures/<name>`. */
export async function project(fixture?: string): Promise<string> {
  const dir = await tmpDir();
  if (fixture) await fs.cp(path.join(FIXTURES, fixture), dir, { recursive: true });
  return dir;
}

/** Runs the CLI in-process. Returns the exit code. */
export async function cli(root: string, ...args: string[]): Promise<number> {
  process.exitCode = 0;
  const [cmd, ...rest] = args;
  await run(['node', 'asm', ...(cmd ? [cmd] : []), '--cwd', root, ...rest]);
  const code = Number(process.exitCode ?? 0);
  process.exitCode = 0;
  return code;
}

export async function read(root: string, rel: string): Promise<string> {
  return fs.readFile(path.join(root, rel), 'utf8');
}

export function exists(root: string, rel: string): boolean {
  return existsSync(path.join(root, rel));
}

/** True if `rel` is a symlink/junction resolving to `target`, or a stub file mentioning AGENTS.md. */
export async function linksTo(root: string, rel: string, target: string): Promise<boolean> {
  const abs = path.join(root, rel);
  const st = await fs.lstat(abs);
  if (st.isSymbolicLink()) return realpathSync(abs).toLowerCase() === realpathSync(path.join(root, target)).toLowerCase();
  return st.isFile() && (await fs.readFile(abs, 'utf8')).includes('AGENTS.md');
}

export async function listTree(dir: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(abs: string, prefix: string): Promise<void> {
    for (const e of await fs.readdir(abs, { withFileTypes: true })) {
      const rel = prefix ? `${prefix}/${e.name}` : e.name;
      out.push(rel);
      if (e.isDirectory()) await walk(path.join(abs, e.name), rel);
    }
  }
  if (existsSync(dir)) await walk(dir, '');
  return out.sort();
}
