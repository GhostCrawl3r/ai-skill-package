import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadCatalog } from '../src/catalog.js';
import { diagnose } from '../src/commands/doctor.js';
import { VERSION } from '../src/constants.js';
import { hashFiles, readTree } from '../src/fs-safe.js';
import { compareVersions, historyDeps, introducedIn, loadHistory } from '../src/history.js';
import { netDeps } from '../src/sources/github.js';
import { cli, exists, listTree, project, read } from './helpers.js';

const originalLoad = historyDeps.load;
afterEach(() => {
  historyDeps.load = originalLoad;
});

const hashOf = async (dir: string) => hashFiles(await readTree(dir));
const skillDir = (root: string, id: string) => path.join(root, '.agents/skills', id);

async function capture(fn: () => Promise<unknown>): Promise<string> {
  const chunks: string[] = [];
  const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
    chunks.push(String(chunk));
    return true;
  });
  try {
    await fn();
  } finally {
    spy.mockRestore();
  }
  return chunks.join('');
}

/**
 * A project set up with humanizer and grill-me, where humanizer is an unedited copy of an
 * older release (1.0.0) and debug and safe-actions were added to the catalog in 1.1.0.
 */
async function olderProject() {
  const root = await project();
  await cli(root, 'init', '--yes', '--skills', 'humanizer,grill-me', '--tools', 'claude');
  const catalog = await loadCatalog();
  const current = (id: string) => hashOf(catalog.find((s) => s.id === id)!.dir);

  await fs.appendFile(path.join(skillDir(root, 'humanizer'), 'SKILL.md'), '\nA line that only existed in 1.0.0.\n');
  const history = {
    skills: {
      humanizer: { [await hashOf(skillDir(root, 'humanizer'))]: '1.0.0', [await current('humanizer')]: '1.2.0' },
      'grill-me': { [await current('grill-me')]: '1.0.0' },
      debug: { [await current('debug')]: '1.1.0' },
      'safe-actions': { [await current('safe-actions')]: '1.1.0' },
    },
  };
  historyDeps.load = async () => history;
  return { root };
}

describe('skill history', () => {
  it('knows the current version of every bundled skill', async () => {
    const history = await loadHistory();
    for (const skill of await loadCatalog()) {
      const hash = await hashOf(skill.dir);
      expect(history.skills[skill.id]?.[hash], `${skill.id} changed; run \`npm run skill-history\``).toBeDefined();
    }
  });

  it('compares versions numerically, with pre-releases first', () => {
    expect(compareVersions('1.10.0', '1.9.0')).toBe(1);
    expect(compareVersions('1.2.0-beta.1', '1.2.0')).toBe(-1);
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
  });

  it('reports the version a skill was introduced in', () => {
    expect(introducedIn({ skills: { x: { a: '1.2.0', b: '1.0.3' } } }, 'x')).toBe('1.0.3');
    expect(introducedIn({ skills: {} }, 'x')).toBeUndefined();
  });
});

describe('update: starter skills', () => {
  it('updates unedited copies from older releases and lists new skills without installing them', async () => {
    const { root } = await olderProject();
    const text = await capture(() => cli(root, 'update', '--yes'));

    expect(await read(root, '.agents/skills/humanizer/SKILL.md')).not.toContain('only existed in 1.0.0');
    expect(text).toContain(`update from 1.0.0 to ${VERSION}`);
    expect(text).toContain('Up to date: grill-me');
    expect(text).toMatch(/New since 1\.0\.0: debug, safe-actions/);
    expect(exists(root, '.agents/skills/debug')).toBe(false);
  });

  it('--new installs every skill added since the project version', async () => {
    const { root } = await olderProject();
    await cli(root, 'update', '--yes', '--new');
    expect((await fs.readdir(path.join(root, '.agents/skills'))).sort()).toEqual(['debug', 'grill-me', 'humanizer', 'safe-actions']);
    expect(await read(root, 'AGENTS.md')).toContain('**safe-actions**');
  });

  it('--new with names installs only those', async () => {
    const { root } = await olderProject();
    await cli(root, 'update', '--yes', '--new', 'debug');
    expect(exists(root, '.agents/skills/debug/SKILL.md')).toBe(true);
    expect(exists(root, '.agents/skills/safe-actions')).toBe(false);
    expect(await cli(root, 'update', '--yes', '--new', 'not-a-skill')).toBe(1);
  });

  it('keeps edited starter skills unless --force, and backs up the edited copy', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    await fs.appendFile(path.join(skillDir(root, 'handoff'), 'SKILL.md'), '\nMy team rule.\n');

    await cli(root, 'update', '--yes');
    expect(await read(root, '.agents/skills/handoff/SKILL.md')).toContain('My team rule.');

    await cli(root, 'update', '--yes', '--force');
    expect(await read(root, '.agents/skills/handoff/SKILL.md')).not.toContain('My team rule.');
    const backups = await listTree(path.join(root, '.ai-skill-master/backup'));
    expect(backups.some((p) => p.endsWith('handoff/SKILL.md'))).toBe(true);
  });

  it('only touches the skills named on the command line', async () => {
    const { root } = await olderProject();
    await cli(root, 'update', '--yes', 'grill-me');
    expect(await read(root, '.agents/skills/humanizer/SKILL.md')).toContain('only existed in 1.0.0');
    expect(exists(root, '.agents/skills/debug')).toBe(false);
  });

  it('refreshes a stale AGENTS.md skills list', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude');
    const agents = await read(root, 'AGENTS.md');
    await fs.writeFile(path.join(root, 'AGENTS.md'), agents.replace(/^- `handoff`.*$/m, ''));
    await cli(root, 'update', '--yes');
    expect((await diagnose(root)).findings.filter((f) => f.level === 'warn' || f.level === 'error')).toEqual([]);
  });

  it('warns about names it cannot update', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    const text = await capture(() => cli(root, 'update', '--yes', 'debug', 'nope'));
    expect(text).toContain('debug isn');
    expect(text).toContain('nope isn');
  });
});

describe('update: CLI version check', () => {
  it('suggests @latest when a newer version is published', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    const seen: string[] = [];
    netDeps.fetch = async (url) => {
      seen.push(url);
      return Response.json({ version: '99.0.0' });
    };
    const text = await capture(() => cli(root, 'update', '--yes'));
    expect(seen).toEqual(['https://registry.npmjs.org/ai-skill-master/latest']);
    expect(text).toContain('99.0.0 is out');
    expect(text).toContain('npx ai-skill-master@latest update');
  });

  it('stays quiet when the registry is unreachable or not newer', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    for (const fetcher of [async () => Response.json({ version: VERSION }), async () => new Response('down', { status: 503 })]) {
      netDeps.fetch = fetcher;
      const text = await capture(async () => expect(await cli(root, 'update', '--yes')).toBe(0));
      expect(text).not.toContain('is out');
    }
  });
});
