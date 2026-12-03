import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { detectExisting } from '../src/detect/index.js';
import { readSkillMeta } from '../src/skill-format.js';
import { cli, exists, linksTo, listTree, project, read } from './helpers.js';

async function backups(root: string): Promise<string[]> {
  const base = path.join(root, '.ai-skill-master/backup');
  const [stamp] = await fs.readdir(base);
  return listTree(path.join(base, stamp!));
}

describe('detect existing setups', () => {
  it('finds Claude skills, commands and CLAUDE.md', async () => {
    const root = await project('claude-repo');
    const items = await detectExisting(root);
    expect(items.map((i) => i.label).sort()).toEqual(['CLAUDE.md', 'deploy', 'git-commit']);
    const cmd = items.find((i) => i.label === 'git-commit')!;
    const md = cmd.skill!.files['SKILL.md']!.toString();
    expect(md).toContain('allowed-tools: Bash(git diff:*)');
    expect(readSkillMeta(md, 'x').description).toBe('Write a conventional commit message for the staged changes');
  });

  it('converts Cursor rules, honouring alwaysApply and globs', async () => {
    const root = await project('cursor-repo');
    const items = await detectExisting(root);
    const style = readSkillMeta(items.find((i) => i.label === 'style')!.skill!.files['SKILL.md']!.toString(), 'style');
    const api = readSkillMeta(items.find((i) => i.label === 'api')!.skill!.files['SKILL.md']!.toString(), 'api');
    expect(style).toMatchObject({ alwaysOn: true, description: 'TypeScript code style' });
    expect(api.alwaysOn).toBe(false);
    expect(api.description).toBe('Rules for files matching src/api/**. API handlers');
    expect(items.some((i) => i.label === '.cursorrules' && i.merge)).toBe(true);
  });

  it('converts Copilot instructions and prompts', async () => {
    const root = await project('copilot-repo');
    const items = await detectExisting(root);
    expect(items.map((i) => i.label).sort()).toEqual(['.github/copilot-instructions.md', 'global', 'review', 'tests']);
    const global = readSkillMeta(items.find((i) => i.label === 'global')!.skill!.files['SKILL.md']!.toString(), 'global');
    expect(global.alwaysOn).toBe(true);
  });

  it('ignores files that are already links or stubs', async () => {
    const root = await project();
    await fs.writeFile(path.join(root, 'AGENTS.md'), '# A\n');
    await fs.writeFile(path.join(root, 'CLAUDE.md'), '@AGENTS.md\n');
    expect(await detectExisting(root)).toEqual([]);
  });

  it('marks an instructions file identical to AGENTS.md as a duplicate', async () => {
    const root = await project();
    await fs.writeFile(path.join(root, 'AGENTS.md'), '# Same\n');
    await fs.writeFile(path.join(root, 'GEMINI.md'), '# Same\r\n');
    const [item] = await detectExisting(root);
    expect(item!.merge).toBeUndefined();
    expect(item!.hint).toMatch(/same as AGENTS.md/);
  });
});

describe('init migrates existing setups', () => {
  it('Claude: moves skills, converts commands, merges CLAUDE.md, backs up and links', async () => {
    const root = await project('claude-repo');
    expect(await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude')).toBe(0);

    expect(await read(root, '.agents/skills/deploy/SKILL.md')).toContain('pnpm deploy:staging');
    expect(exists(root, '.agents/skills/git-commit/SKILL.md')).toBe(true);
    const agents = await read(root, 'AGENTS.md');
    expect(agents).toContain('## From CLAUDE.md');
    expect(agents).toContain('### House rules');
    expect(agents).toContain('Never run migrations against production.');
    expect(await linksTo(root, 'CLAUDE.md', 'AGENTS.md')).toBe(true);
    expect(await linksTo(root, '.claude/skills', '.agents/skills')).toBe(true);
    expect(exists(root, '.claude/commands')).toBe(false);

    const saved = await backups(root);
    expect(saved).toEqual(expect.arrayContaining(['CLAUDE.md', '.claude/skills/deploy/SKILL.md', '.claude/commands/git/commit.md']));
  });

  it('Cursor: rules become skills and always-on rules are listed in AGENTS.md', async () => {
    const root = await project('cursor-repo');
    await cli(root, 'init', '--yes', '--skills', 'brevity', '--tools', 'cursor');
    const agents = await read(root, 'AGENTS.md');
    expect(agents).toMatch(/\*\*style\*\*: TypeScript code style/);
    expect(agents).toContain('- `api`:');
    expect(agents).toContain('## From .cursorrules');
    expect(exists(root, '.cursorrules')).toBe(false);
    expect(exists(root, '.cursor/rules/style.mdc')).toBe(false);
  });

  it('Copilot: instructions file is merged and replaced by a link', async () => {
    const root = await project('copilot-repo');
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'copilot');
    expect(await read(root, 'AGENTS.md')).toContain('Always answer in British English.');
    expect(await linksTo(root, '.github/copilot-instructions.md', 'AGENTS.md')).toBe(true);
    expect(exists(root, '.agents/skills/review/SKILL.md')).toBe(true);
    expect(exists(root, '.github/prompts')).toBe(false);
  });

  it('Gemini: GEMINI.md is merged', async () => {
    const root = await project('gemini-repo');
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'gemini');
    expect(await read(root, 'AGENTS.md')).toContain('Run `make test` before committing.');
    expect(await linksTo(root, 'GEMINI.md', 'AGENTS.md')).toBe(true);
  });

  it('leaves files of tools that were not selected in place', async () => {
    const root = await project('copilot-repo');
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude');
    expect((await read(root, '.github/copilot-instructions.md')).trim()).toBe('Always answer in British English.');
    expect(exists(root, '.github/prompts/review.prompt.md')).toBe(true);
  });

  it('--no-migrate leaves everything alone', async () => {
    const root = await project('claude-repo');
    await cli(root, 'init', '--yes', '--no-migrate', '--skills', 'handoff', '--tools', 'claude');
    expect(await read(root, 'CLAUDE.md')).toContain('House rules');
    expect(exists(root, '.claude/skills/deploy/SKILL.md')).toBe(true);
  });

  it('import --local migrates and relinks', async () => {
    const root = await project('gemini-repo');
    await cli(root, 'import', '--local', '--yes');
    expect(await linksTo(root, 'GEMINI.md', 'AGENTS.md')).toBe(true);
    expect(await read(root, 'AGENTS.md')).toContain('make test');
  });
});
