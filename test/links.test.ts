import fs from 'node:fs/promises';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { createLink, detectLinkedTools, inspectLink, LinkConflictError, linkDeps } from '../src/links.js';
import { TOOLS } from '../src/tools.js';
import { linksTo, read, tmpDir } from './helpers.js';

const original = { ...linkDeps };
afterEach(() => Object.assign(linkDeps, original));

const eperm = () => Object.assign(new Error('EPERM: operation not permitted'), { code: 'EPERM' });

async function seed(root: string): Promise<void> {
  await fs.mkdir(path.join(root, '.agents', 'skills'), { recursive: true });
  await fs.writeFile(path.join(root, 'AGENTS.md'), '# AGENTS.md\n');
}

const claudeMd = TOOLS.claude.links[0]!;
const claudeSkills = TOOLS.claude.links[1]!;

describe('links', () => {
  it('creates file and folder links that resolve to the source', async () => {
    const root = await tmpDir();
    await seed(root);
    await createLink(root, claudeMd);
    await createLink(root, claudeSkills);
    expect(await linksTo(root, 'CLAUDE.md', 'AGENTS.md')).toBe(true);
    expect(await linksTo(root, '.claude/skills', '.agents/skills')).toBe(true);
    expect(await inspectLink(root, claudeSkills)).toMatch(/ok|stub/);
    expect(await detectLinkedTools(root)).toEqual(expect.arrayContaining(['claude', 'codex']));
  });

  it('is a no-op when the link already exists', async () => {
    const root = await tmpDir();
    await seed(root);
    await createLink(root, claudeSkills);
    expect(await createLink(root, claudeSkills)).toBe('unchanged');
  });

  it('refuses to replace a real file', async () => {
    const root = await tmpDir();
    await seed(root);
    await fs.writeFile(path.join(root, 'CLAUDE.md'), 'mine');
    expect(await inspectLink(root, claudeMd)).toBe('conflict-file');
    await expect(createLink(root, claudeMd)).rejects.toBeInstanceOf(LinkConflictError);
  });

  it('falls back to a junction for folders when Windows refuses symlinks', async () => {
    const root = await tmpDir();
    await seed(root);
    const calls: string[] = [];
    linkDeps.platform = 'win32';
    linkDeps.symlink = async (target, p, type) => {
      calls.push(type ?? 'none');
      if (type !== 'junction') throw eperm();
      return original.symlink(target, p, process.platform === 'win32' ? 'junction' : 'dir');
    };
    expect(await createLink(root, claudeSkills)).toBe('junction');
    expect(calls).toEqual(['dir', 'junction']);
    expect(await linksTo(root, '.claude/skills', '.agents/skills')).toBe(true);
  });

  it('writes a stub when file symlinks are not permitted (EPERM)', async () => {
    const root = await tmpDir();
    await seed(root);
    linkDeps.symlink = async () => {
      throw eperm();
    };
    expect(await createLink(root, claudeMd)).toBe('stub');
    expect(await read(root, 'CLAUDE.md')).toBe('@AGENTS.md\n');
    expect(await inspectLink(root, claudeMd)).toBe('stub');
    expect(await createLink(root, claudeMd)).toBe('unchanged');
  });

  it('repairs a link pointing at the wrong place', async () => {
    const root = await tmpDir();
    await seed(root);
    await fs.mkdir(path.join(root, 'elsewhere'));
    await fs.mkdir(path.join(root, '.claude'));
    try {
      await fs.symlink(path.join(root, 'elsewhere'), path.join(root, '.claude', 'skills'), 'junction');
    } catch {
      return;
    }
    expect(await inspectLink(root, claudeSkills)).toBe('wrong-link');
    await createLink(root, claudeSkills);
    expect(await linksTo(root, '.claude/skills', '.agents/skills')).toBe(true);
  });
});
