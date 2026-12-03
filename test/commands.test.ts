import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { diagnose } from '../src/commands/doctor.js';
import { listRows } from '../src/commands/list.js';
import { renderDiff } from '../src/diff.js';
import { renderTemplate, scaffoldSkill } from '../src/scaffold.js';
import { readSkillMeta, validateSkill } from '../src/skill-format.js';
import { renderBanner, wordmark } from '../src/ui/banner.js';
import { renderTree } from '../src/ui/tree.js';
import { cli, exists, linksTo, project, read } from './helpers.js';

describe('new', () => {
  it('creates a workflow skill non-interactively and lists it in AGENTS.md', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude');
    const code = await cli(root, 'new', 'release-notes', '--yes', '-d', 'Use when asked for release notes: drafts a changelog entry.', '-k', 'workflow', '--sections', 'examples,verify');
    expect(code).toBe(0);
    const md = await read(root, '.agents/skills/release-notes/SKILL.md');
    expect(validateSkill(md, 'release-notes')).toEqual([]);
    expect(md).toContain('## Steps');
    expect(md).toContain('## Example');
    expect(md).not.toContain('## When not to use');
    expect(md).not.toContain('{{');
    expect(readSkillMeta(md, 'x').description).toBe('Use when asked for release notes: drafts a changelog entry.');
    expect(await read(root, 'AGENTS.md')).toContain('`release-notes`');
    expect(exists(root, '.claude/skills/release-notes/SKILL.md')).toBe(true);
  });

  it('adds always-on rules to the rules section', async () => {
    const root = await project();
    await cli(root, 'new', 'no-console', '--yes', '-d', 'Never leave console.log in committed code.', '-k', 'rule');
    expect(await read(root, 'AGENTS.md')).toContain('**no-console**');
  });

  it('includes the scripts folder for the scripts kind', async () => {
    const root = await project();
    await cli(root, 'new', 'lint-fix', '--yes', '-d', 'Run the lint fixer.', '-k', 'scripts');
    expect(exists(root, '.agents/skills/lint-fix/scripts/run.mjs')).toBe(true);
    expect(await read(root, '.agents/skills/lint-fix/SKILL.md')).toContain('.agents/skills/lint-fix/scripts/run.mjs');
  });

  it('rejects duplicate or invalid names', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    expect(await cli(root, 'new', 'handoff', '--yes', '-d', 'x')).toBe(1);
    expect(await cli(root, 'new', 'ok-name', '--yes', '-d', 'x', '-k', 'nope')).toBe(1);
  });

  it('renders template flags and variables', () => {
    const out = renderTemplate('# {{title}}\n{{#a}}\nA\n{{/a}}\n{{#b}}\nB\n{{/b}}\nend', { title: 'T' }, { a: true, b: false });
    expect(out).toBe('# T\nA\nend');
  });

  it('quotes descriptions that need it in YAML', async () => {
    const files = await scaffoldSkill({ name: 'x', description: 'Use: when "quoted" #tag', kind: 'basic', sections: [] });
    expect(readSkillMeta(files['SKILL.md']!.toString(), 'x').description).toBe('Use: when "quoted" #tag');
  });
});

describe('doctor', () => {
  it('reports a healthy project', async () => {
    const root = await project();
    await cli(root, 'init', '--yes');
    const report = await diagnose(root);
    expect(report.findings.filter((f) => f.level === 'error' || f.level === 'warn')).toEqual([]);
  });

  it('detects and fixes a broken link and a stale AGENTS.md', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude');
    await fs.rm(path.join(root, 'CLAUDE.md'));
    await fs.mkdir(path.join(root, '.agents/skills/extra'));
    await fs.writeFile(path.join(root, '.agents/skills/extra/SKILL.md'), '---\nname: extra\ndescription: Extra skill.\n---\nBody\n');

    const report = await diagnose(root);
    expect(report.toolsToRepair).toEqual(['claude']);
    expect(report.findings.some((f) => /out of date/.test(f.message))).toBe(true);

    expect(await cli(root, 'doctor', '--fix', '--yes')).toBe(0);
    expect(await linksTo(root, 'CLAUDE.md', 'AGENTS.md')).toBe(true);
    expect(await read(root, 'AGENTS.md')).toContain('`extra`');
    expect((await diagnose(root)).findings.filter((f) => f.level === 'error' || f.level === 'warn')).toEqual([]);
  });

  it('flags invalid skills and exits non-zero on errors', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    await fs.mkdir(path.join(root, '.agents/skills/broken'));
    await fs.writeFile(path.join(root, '.agents/skills/broken/SKILL.md'), 'no frontmatter');
    expect(await cli(root, 'doctor')).toBe(1);
  });
});

describe('list', () => {
  it('shows installed and available skills with their source', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    const rows = await listRows(root);
    expect(rows.find((r) => r.name === 'handoff')).toMatchObject({ status: 'installed', source: 'bundled' });
    expect(rows.find((r) => r.name === 'spec')).toMatchObject({ status: 'available' });
  });
});

describe('ui', () => {
  it('renders a change tree', () => {
    const out = renderTree([
      { path: '.agents/skills/a/SKILL.md', tag: 'new' },
      { path: 'CLAUDE.md', tag: 'backup' },
      { path: 'CLAUDE.md', tag: 'link', note: 'AGENTS.md' },
    ]);
    expect(out).toContain('└── skills/');
    expect(out).toContain('SKILL.md + new');
    expect(out).toContain('CLAUDE.md -> link to AGENTS.md (original backed up)');
  });

  it('renders the wordmark and falls back to plain text without color', () => {
    expect(wordmark('AI').split('\n')).toHaveLength(2);
    expect(renderBanner('1.2.3')).toContain('AI-Skill-Master');
  });

  it('renders a readable diff', () => {
    const out = renderDiff('a\nb\nc\n', 'a\nB\nc\n');
    expect(out).toContain('- b');
    expect(out).toContain('+ B');
  });
});
