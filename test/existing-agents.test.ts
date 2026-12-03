import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { analyzeAgentsMd, removeOverlappingSections } from '../src/agents-md.js';
import { diagnose } from '../src/commands/doctor.js';
import { readSkillMeta, withAlwaysOn } from '../src/skill-format.js';
import { cli, exists, listTree, project, read } from './helpers.js';

const HAND_WRITTEN = `# AGENTS.md

## Project

A shop. Use pnpm.

## Always-on rules

1. **foo**: Do the foo thing. See \`.agents/skills/foo/SKILL.md\`.
2. **bar**: Do the bar thing. See \`.agents/skills/bar/SKILL.md\`.

## Skills

- \`baz\`: On demand.

## Style

Keep it short.
`;

async function existingRepo(): Promise<string> {
  const root = await project();
  await fs.writeFile(path.join(root, 'AGENTS.md'), HAND_WRITTEN);
  for (const id of ['foo', 'bar', 'baz']) {
    await fs.mkdir(path.join(root, '.agents/skills', id), { recursive: true });
    await fs.writeFile(
      path.join(root, '.agents/skills', id, 'SKILL.md'),
      `---\n# keep this comment\nname: ${id}\ndescription: The ${id} skill.\n---\n\nBody of ${id}.\n`,
    );
  }
  return root;
}

const count = (text: string, needle: string) => text.split(needle).length - 1;

describe('analyzeAgentsMd', () => {
  it('finds sections that duplicate the managed block and skills listed as rules', () => {
    const a = analyzeAgentsMd(HAND_WRITTEN);
    expect(a.overlapping).toEqual(['Always-on rules', 'Skills']);
    expect(a.ruleRefs).toEqual(expect.arrayContaining(['foo', 'bar']));
    expect(a.ruleRefs).not.toContain('baz');
  });

  it('ignores headings inside the managed block and code fences', () => {
    const md = '## Notes\n\n```md\n## Skills\n```\n\n<!-- ai-skill-master:start -->\n## Skills\n<!-- ai-skill-master:end -->\n';
    expect(analyzeAgentsMd(md).overlapping).toEqual([]);
  });

  it('puts the managed block where the first duplicated section was and keeps the rest', () => {
    const out = removeOverlappingSections(HAND_WRITTEN);
    expect(out).not.toContain('## Skills');
    expect(out).not.toContain('## Always-on rules');
    expect(out.indexOf('## Project')).toBeLessThan(out.indexOf('<!-- ai-skill-master:start -->'));
    expect(out.indexOf('<!-- ai-skill-master:end -->')).toBeLessThan(out.indexOf('## Style'));
  });
});

describe('withAlwaysOn', () => {
  it('adds the flag and keeps comments, body and line endings', () => {
    const md = '---\r\n# note\r\nname: a\r\ndescription: A.\r\n---\r\n\r\nBody\r\n';
    const out = withAlwaysOn(md)!;
    expect(readSkillMeta(out, 'a').alwaysOn).toBe(true);
    expect(out).toContain('# note');
    expect(out.endsWith('\r\n\r\nBody\r\n')).toBe(true);
    expect(out.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('returns null without frontmatter', () => {
    expect(withAlwaysOn('no frontmatter')).toBeNull();
  });
});

describe('init in a repo with a hand-written AGENTS.md', () => {
  it('lists rules and skills once, keeps rules as rules, and backs up the original', async () => {
    const root = await existingRepo();
    expect(await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'claude')).toBe(0);

    const agents = await read(root, 'AGENTS.md');
    expect(count(agents, '## Always-on rules')).toBe(1);
    expect(count(agents, '## Skills')).toBe(1);
    expect(agents).toContain('A shop. Use pnpm.');
    expect(agents).toContain('## Style');
    const rules = agents.slice(agents.indexOf('## Always-on rules'), agents.indexOf('## Skills'));
    expect(rules).toContain('**foo**');
    expect(rules).toContain('**bar**');
    expect(rules).not.toContain('baz');

    const foo = await read(root, '.agents/skills/foo/SKILL.md');
    expect(readSkillMeta(foo, 'foo').alwaysOn).toBe(true);
    expect(foo).toContain('# keep this comment');
    expect(readSkillMeta(await read(root, '.agents/skills/baz/SKILL.md'), 'baz').alwaysOn).toBe(false);

    const backups = await listTree(path.join(root, '.ai-skill-master/backup'));
    const original = backups.find((p) => p.endsWith('/AGENTS.md'))!;
    expect(await read(root, `.ai-skill-master/backup/${original}`)).toBe(HAND_WRITTEN);

    const report = await diagnose(root);
    expect(report.findings.filter((f) => f.level === 'warn' || f.level === 'error')).toEqual([]);
  });

  it('is idempotent', async () => {
    const root = await existingRepo();
    await cli(root, 'init', '--yes', '--tools', 'claude');
    const first = await read(root, 'AGENTS.md');
    await cli(root, 'init', '--yes', '--tools', 'claude');
    expect(await read(root, 'AGENTS.md')).toBe(first);
  });

  it('changes nothing in a dry run', async () => {
    const root = await existingRepo();
    await cli(root, 'init', '--yes', '--tools', 'claude', '--dry-run');
    expect(await read(root, 'AGENTS.md')).toBe(HAND_WRITTEN);
    expect(exists(root, '.ai-skill-master')).toBe(false);
  });
});

describe('doctor in a repo with a hand-written AGENTS.md', () => {
  it('warns about duplicated sections and rules without the flag, and --fix resolves them', async () => {
    const root = await existingRepo();
    const before = await diagnose(root);
    const warnings = before.findings.filter((f) => f.level === 'warn').map((f) => `${f.area}: ${f.message}`);
    expect(warnings.some((w) => w.includes('"## Skills"'))).toBe(true);
    expect(warnings.some((w) => w.startsWith('skill foo:') && w.includes('always-on'))).toBe(true);
    expect(warnings.some((w) => w.startsWith('skill baz:'))).toBe(false);

    await cli(root, 'doctor', '--fix', '--yes');
    const after = await diagnose(root);
    expect(after.findings.filter((f) => f.level === 'warn' || f.level === 'error')).toEqual([]);
  });

  it('prints the result of the checks after fixing, not the counts from before', async () => {
    const root = await project();
    await cli(root, 'init', '--yes', '--skills', 'handoff', '--tools', 'codex');
    await fs.mkdir(path.join(root, '.agents/skills/extra'));
    await fs.writeFile(path.join(root, '.agents/skills/extra/SKILL.md'), '---\nname: extra\ndescription: Extra skill.\n---\nBody\n');

    const output: string[] = [];
    const spy = vi.spyOn(process.stdout, 'write').mockImplementation((chunk: string | Uint8Array) => {
      output.push(String(chunk));
      return true;
    });
    try {
      expect(await cli(root, 'doctor', '--fix', '--yes')).toBe(0);
    } finally {
      spy.mockRestore();
    }
    const text = output.join('');
    expect(text).toContain('Fixed. All good.');
    expect(text).not.toMatch(/\d+ error\(s\), \d+ warning\(s\)/);
  });
});
