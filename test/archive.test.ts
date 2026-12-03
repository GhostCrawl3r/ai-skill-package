import fs from 'node:fs/promises';
import path from 'node:path';
import * as tar from 'tar';
import { describe, expect, it } from 'vitest';
import { createArchiveGuard, extractTarball, UnsafeArchiveError } from '../src/sources/archive.js';
import { listTree, tmpDir } from './helpers.js';

describe('archive guard', () => {
  const guard = () => createArchiveGuard({ maxFileBytes: 100, maxTotalBytes: 250 });

  it('allows normal files and folders', () => {
    const g = guard();
    expect(g.check('repo-sha/skills/', 'Directory', 0)).toBe(true);
    expect(g.check('repo-sha/skills/a/SKILL.md', 'File', 50)).toBe(true);
  });

  it('throws on path traversal and absolute paths', () => {
    expect(() => guard().check('repo-sha/../../etc/passwd', 'File', 1)).toThrow(UnsafeArchiveError);
    expect(() => guard().check('/etc/passwd', 'File', 1)).toThrow(UnsafeArchiveError);
    expect(() => guard().check('C:/Windows/x', 'File', 1)).toThrow(UnsafeArchiveError);
    expect(() => guard().check('repo-sha\\..\\x', 'File', 1)).toThrow(UnsafeArchiveError);
  });

  it('skips symlinks, hard links and oversized files', () => {
    const g = guard();
    expect(g.check('repo-sha/link', 'SymbolicLink', 0)).toBe(false);
    expect(g.check('repo-sha/hard', 'Link', 0)).toBe(false);
    expect(g.check('repo-sha/big.bin', 'File', 101)).toBe(false);
    expect(g.skipped).toEqual(['link (link)', 'hard (link)', 'big.bin (over 0 KB)']);
  });

  it('skips device files and other special entries', () => {
    expect(guard().check('repo-sha/dev', 'CharacterDevice', 0)).toBe(false);
  });

  it('throws once the extracted total exceeds the limit', () => {
    const g = guard();
    g.check('r/a', 'File', 100);
    g.check('r/b', 'File', 100);
    expect(() => g.check('r/c', 'File', 100)).toThrow(/larger than/);
  });
});

describe('extractTarball', () => {
  it('extracts a GitHub-style tarball, stripping the top folder and dropping symlinks', async () => {
    const src = await tmpDir();
    const top = path.join(src, 'repo-abc123');
    await fs.mkdir(path.join(top, 'skills', 'a'), { recursive: true });
    await fs.writeFile(path.join(top, 'skills', 'a', 'SKILL.md'), '---\nname: a\ndescription: d\n---\n');
    let linked = true;
    try {
      await fs.symlink('skills/a/SKILL.md', path.join(top, 'link.md'), 'file');
    } catch {
      linked = false;
    }
    const tarFile = path.join(src, 'out.tgz');
    await tar.c({ gzip: true, file: tarFile, cwd: src, portable: true }, ['repo-abc123']);

    const { dir, skipped, cleanup } = await extractTarball(await fs.readFile(tarFile));
    try {
      expect(await listTree(dir)).toEqual(['skills', 'skills/a', 'skills/a/SKILL.md']);
      if (linked) expect(skipped).toEqual(['link.md (link)']);
    } finally {
      await cleanup();
    }
  });

  it('rejects downloads over the size limit before extracting', async () => {
    await expect(extractTarball(Buffer.alloc(10 * 1024 * 1024 + 1))).rejects.toThrow(UnsafeArchiveError);
  });
});
