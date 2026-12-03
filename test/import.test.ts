import fs from 'node:fs/promises';
import path from 'node:path';
import * as tar from 'tar';
import { afterEach, describe, expect, it } from 'vitest';
import { netDeps } from '../src/sources/github.js';
import { readLock } from '../src/sources/lock.js';
import { cli, exists, FIXTURES, project, read, tmpDir } from './helpers.js';

const SHA = 'a'.repeat(40);
const originalFetch = netDeps.fetch;
afterEach(() => {
  netDeps.fetch = originalFetch;
});

async function tarballOf(dir: string): Promise<Buffer> {
  const work = await tmpDir();
  await fs.cp(dir, path.join(work, `repo-${SHA}`), { recursive: true });
  const file = path.join(work, 'x.tgz');
  await tar.c({ gzip: true, file, cwd: work, portable: true }, [`repo-${SHA}`]);
  return fs.readFile(file);
}

function mockGitHub(tarball: Buffer, seen: string[] = []): void {
  netDeps.fetch = async (url) => {
    seen.push(url);
    if (url.includes('api.github.com') && url.includes('/commits/')) return new Response(SHA);
    if (url.startsWith('https://codeload.github.com/')) return new Response(new Uint8Array(tarball));
    return new Response('not found', { status: 404 });
  };
}

describe('import from a local folder', () => {
  it('imports chosen skills, records them in the lock file and lists them in AGENTS.md', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude');
    const source = path.join(FIXTURES, 'skills-source');
    expect(await cli(root, 'import', source, '--skills', 'alpha', '--yes')).toBe(0);
    expect(await read(root, '.agents/skills/alpha/SKILL.md')).toContain('Say "alpha"');
    expect(exists(root, '.agents/skills/beta')).toBe(false);
    expect(await read(root, 'AGENTS.md')).toContain('`alpha`');
    const lock = await readLock(root);
    expect(lock.skills.alpha).toMatchObject({ type: 'local', path: 'skills/alpha', source });
    expect(exists(root, '.claude/skills/alpha/SKILL.md')).toBe(true);
  });

  it('requires --skills or --all when several skills are found non-interactively', async () => {
    const root = await project();
    expect(await cli(root, 'import', path.join(FIXTURES, 'skills-source'), '--yes')).toBe(1);
    expect(exists(root, '.agents')).toBe(false);
  });

  it('copies helper scripts with the skill', async () => {
    const root = await project();
    await cli(root, 'import', path.join(FIXTURES, 'skills-source'), '--all', '--yes');
    expect(exists(root, '.agents/skills/beta/scripts/run.mjs')).toBe(true);
  });
});

describe('import from GitHub (mocked)', () => {
  it('downloads the tarball by commit and imports a subpath skill', async () => {
    const seen: string[] = [];
    mockGitHub(await tarballOf(path.join(FIXTURES, 'skills-source')), seen);
    const root = await project();
    expect(await cli(root, 'import', 'acme/skills/skills/beta', '--yes')).toBe(0);
    expect(seen).toContain(`https://codeload.github.com/acme/skills/tar.gz/${SHA}`);
    expect(exists(root, '.agents/skills/beta/SKILL.md')).toBe(true);
    const lock = await readLock(root);
    expect(lock.skills.beta).toMatchObject({ type: 'github', owner: 'acme', repo: 'skills', sha: SHA, path: 'skills/beta' });
  });

  it('reports a helpful error on 404', async () => {
    netDeps.fetch = async () => new Response('nope', { status: 404 });
    const root = await project();
    expect(await cli(root, 'import', 'acme/missing', '--yes')).toBe(1);
  });
});

describe('update', () => {
  async function setup() {
    const source = await tmpDir();
    await fs.cp(path.join(FIXTURES, 'skills-source'), source, { recursive: true });
    const root = await project();
    await cli(root, 'import', source, '--skills', 'alpha', '--yes');
    return { source, root, skillFile: path.join(source, 'skills/alpha/SKILL.md') };
  }

  it('reports up to date when nothing changed', async () => {
    const { root } = await setup();
    const before = await read(root, '.agents/skills-lock.json');
    expect(await cli(root, 'update', '--yes')).toBe(0);
    expect(await read(root, '.agents/skills-lock.json')).toBe(before);
  });

  it('applies upstream changes and updates the lock hash', async () => {
    const { root, skillFile } = await setup();
    const oldHash = (await readLock(root)).skills.alpha!.hash;
    await fs.appendFile(skillFile, '\nNew upstream line.\n');
    await cli(root, 'update', '--yes');
    expect(await read(root, '.agents/skills/alpha/SKILL.md')).toContain('New upstream line.');
    const lock = await readLock(root);
    expect(lock.skills.alpha!.hash).not.toBe(oldHash);
    expect(lock.skills.alpha!.updatedAt).toBeDefined();
  });

  it('keeps local edits unless --force', async () => {
    const { root, skillFile } = await setup();
    await fs.appendFile(skillFile, '\nUpstream.\n');
    await fs.appendFile(path.join(root, '.agents/skills/alpha/SKILL.md'), '\nMine.\n');
    await cli(root, 'update', '--yes');
    expect(await read(root, '.agents/skills/alpha/SKILL.md')).toContain('Mine.');
    await cli(root, 'update', '--yes', '--force');
    const now = await read(root, '.agents/skills/alpha/SKILL.md');
    expect(now).toContain('Upstream.');
    expect(now).not.toContain('Mine.');
  });
});
