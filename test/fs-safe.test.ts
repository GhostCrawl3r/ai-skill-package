import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { hashFiles, isInside, moveToBackup, OutsideRootError, readTree, resolveInside, writeFileSafe } from '../src/fs-safe.js';
import { exists, tmpDir } from './helpers.js';

describe('fs-safe', () => {
  it('detects paths inside and outside the root', () => {
    const root = path.resolve('/project');
    expect(isInside(root, path.join(root, 'a/b'))).toBe(true);
    expect(isInside(root, root)).toBe(true);
    expect(isInside(root, path.resolve('/project-other'))).toBe(false);
    expect(isInside(root, path.resolve('/'))).toBe(false);
  });

  it('refuses to resolve outside the root', async () => {
    const root = await tmpDir();
    expect(() => resolveInside(root, '../escape.txt')).toThrow(OutsideRootError);
    expect(() => resolveInside(root, path.resolve('/etc/passwd'))).toThrow(OutsideRootError);
    await expect(writeFileSafe(root, '../escape.txt', 'x')).rejects.toThrow(OutsideRootError);
  });

  it('refuses to write through a symlinked folder that points outside', async () => {
    const root = await tmpDir();
    const outside = await tmpDir();
    try {
      await fs.symlink(outside, path.join(root, 'evil'), 'junction');
    } catch {
      return; // symlinks unavailable on this machine
    }
    expect(() => resolveInside(root, 'evil/file.txt')).toThrow(OutsideRootError);
  });

  it('moves files into a timestamped backup folder', async () => {
    const root = await tmpDir();
    await writeFileSafe(root, 'CLAUDE.md', 'old');
    const rel = await moveToBackup(root, 'CLAUDE.md', 'stamp');
    expect(rel).toBe('.ai-skill-master/backup/stamp/CLAUDE.md');
    expect(exists(root, 'CLAUDE.md')).toBe(false);
    expect(await fs.readFile(path.join(root, rel), 'utf8')).toBe('old');
  });

  it('hashes trees independent of line endings', async () => {
    const a = { 'SKILL.md': Buffer.from('a\nb\n') };
    const b = { 'SKILL.md': Buffer.from('a\r\nb\r\n') };
    expect(hashFiles(a)).toBe(hashFiles(b));
    expect(hashFiles(a)).not.toBe(hashFiles({ 'SKILL.md': Buffer.from('a\nc\n') }));
  });

  it('reads a tree with posix keys and skips node_modules', async () => {
    const root = await tmpDir();
    await writeFileSafe(root, 'x/SKILL.md', '1');
    await writeFileSafe(root, 'x/scripts/run.mjs', '2');
    await writeFileSafe(root, 'x/node_modules/dep/index.js', '3');
    expect(Object.keys(await readTree(path.join(root, 'x'))).sort()).toEqual(['SKILL.md', 'scripts/run.mjs']);
  });
});
