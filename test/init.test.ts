import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { BLOCK_START } from '../src/constants.js';
import { cli, exists, linksTo, listTree, project, read } from './helpers.js';

describe('init', () => {
  it('sets up an empty project with default skills and every tool', async () => {
    const root = await project();
    expect(await cli(root, 'init', '--yes')).toBe(0);

    const agents = await read(root, 'AGENTS.md');
    expect(agents).toContain('## Project');
    expect(agents).toContain(BLOCK_START);
    expect(agents).toContain('**token-efficiency**');
    expect(agents).toContain('**safe-actions**');
    for (const skill of ['grill-me', 'handoff', 'humanizer', 'safe-actions', 'token-efficiency']) {
      expect(exists(root, `.agents/skills/${skill}/SKILL.md`)).toBe(true);
      expect(agents).toContain(skill);
    }
    expect(await linksTo(root, 'CLAUDE.md', 'AGENTS.md')).toBe(true);
    expect(await linksTo(root, 'GEMINI.md', 'AGENTS.md')).toBe(true);
    expect(await linksTo(root, '.github/copilot-instructions.md', 'AGENTS.md')).toBe(true);
    for (const dir of ['.claude/skills', '.cursor/skills', '.github/skills']) {
      expect(await linksTo(root, dir, '.agents/skills')).toBe(true);
    }
    // Skills are visible through the links.
    expect(exists(root, '.claude/skills/handoff/SKILL.md')).toBe(true);
  });

  it('is idempotent', async () => {
    const root = await project();
    await cli(root, 'init', '--yes');
    const before = await read(root, 'AGENTS.md');
    const treeBefore = await listTree(path.join(root, '.agents'));
    expect(await cli(root, 'init', '--yes')).toBe(0);
    expect(await read(root, 'AGENTS.md')).toBe(before);
    expect(await listTree(path.join(root, '.agents'))).toEqual(treeBefore);
    expect(exists(root, '.ai-skill-master')).toBe(false);
  });

  it('writes nothing with --dry-run', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--all', '--dry-run');
    expect(await fs.readdir(root)).toEqual([]);
  });

  it('honours --skills and --tools', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'spec,plan,build', '--tools', 'claude');
    expect((await fs.readdir(path.join(root, '.agents/skills'))).sort()).toEqual(['build', 'plan', 'spec']);
    expect(exists(root, 'CLAUDE.md')).toBe(true);
    expect(exists(root, 'GEMINI.md')).toBe(false);
    expect(exists(root, '.cursor')).toBe(false);
  });

  it('keeps existing AGENTS.md content and adds the managed block', async () => {
    const root = await project();
    await fs.writeFile(path.join(root, 'AGENTS.md'), '# My rules\n\nDo the thing.\n');
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    const agents = await read(root, 'AGENTS.md');
    expect(agents.startsWith('# My rules\n\nDo the thing.\n')).toBe(true);
    expect(agents).toContain('`handoff`');
  });

  it('keeps a customised skill unless --force', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    const file = path.join(root, '.agents/skills/handoff/SKILL.md');
    await fs.appendFile(file, '\nMy tweak.\n');
    await cli(root, 'add', 'handoff', '--yes');
    expect(await fs.readFile(file, 'utf8')).toContain('My tweak.');
    await cli(root, 'add', 'handoff', '--yes', '--force');
    expect(await fs.readFile(file, 'utf8')).not.toContain('My tweak.');
    const backups = await listTree(path.join(root, '.ai-skill-master/backup'));
    expect(backups.some((p) => p.endsWith('handoff/SKILL.md'))).toBe(true);
    expect(await read(root, '.gitignore')).toContain('.ai-skill-master/');
  });

  it('skips a link blocked by a real file unless --force', async () => {
    const root = await project();
    await fs.writeFile(path.join(root, 'GEMINI.md'), '@AGENTS.md\n');
    await fs.mkdir(path.join(root, '.github'));
    await fs.writeFile(path.join(root, '.github/copilot-instructions.md'), 'Hand-written.');
    await cli(root, 'init', '--yes', '--no-migrate', '--tools', 'copilot,gemini');
    expect(await read(root, '.github/copilot-instructions.md')).toBe('Hand-written.');
    await cli(root, 'link', '--yes', '--tools', 'copilot', '--force');
    expect(await linksTo(root, '.github/copilot-instructions.md', 'AGENTS.md')).toBe(true);
  });

  it('fails cleanly on an unknown tool', async () => {
    const root = await project();
    expect(await cli(root, 'init', '--yes', '--tools', 'vim')).toBe(1);
  });
});
