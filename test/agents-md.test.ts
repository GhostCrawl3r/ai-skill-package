import { describe, expect, it } from 'vitest';
import {
  appendImportedSection,
  extractManagedBlock,
  hasManagedBlock,
  renderManagedBlock,
  upsertManagedBlock,
} from '../src/agents-md.js';
import { BLOCK_END, BLOCK_START } from '../src/constants.js';

const skills = [
  { id: 'handoff', description: 'Write a handoff note.', alwaysOn: false },
  { id: 'brevity', description: 'Be brief.', alwaysOn: true },
];

describe('renderManagedBlock', () => {
  it('lists always-on rules and on-demand skills separately', () => {
    const block = renderManagedBlock(skills, ['claude']);
    expect(block.startsWith(BLOCK_START)).toBe(true);
    expect(block.endsWith(BLOCK_END)).toBe(true);
    expect(block).toContain('## Always-on rules');
    expect(block).toContain('1. **brevity**: Be brief. See `.agents/skills/brevity/SKILL.md`.');
    expect(block).toContain('- `handoff`: Write a handoff note.');
    expect(block).toContain('- `CLAUDE.md` -> `AGENTS.md`');
    expect(block).not.toContain('GEMINI.md');
  });

  it('omits the always-on section when there are no rules', () => {
    const block = renderManagedBlock([skills[0]!], []);
    expect(block).not.toContain('Always-on rules');
  });

  it('suggests adding skills when there are none', () => {
    expect(renderManagedBlock([], [])).toContain('npx ai-skill-master add');
  });
});

describe('upsertManagedBlock', () => {
  const block = renderManagedBlock(skills, []);

  it('appends the block when missing and keeps user content', () => {
    const result = upsertManagedBlock('# My project\n\nHand-written notes.\n', block);
    expect(result).toContain('Hand-written notes.');
    expect(hasManagedBlock(result)).toBe(true);
  });

  it('replaces only the content between markers', () => {
    const first = upsertManagedBlock('# Top\n', block);
    const withAfter = `${first}\n## After\n\nKeep me.\n`;
    const next = renderManagedBlock([skills[0]!], []);
    const result = upsertManagedBlock(withAfter, next);
    expect(result).toContain('# Top');
    expect(result).toContain('Keep me.');
    expect(result).not.toContain('**brevity**');
    expect(result.match(new RegExp(BLOCK_START, 'g'))).toHaveLength(1);
  });

  it('is idempotent', () => {
    const once = upsertManagedBlock('# Top\n', block);
    expect(upsertManagedBlock(once, block)).toBe(once);
  });

  it('preserves CRLF line endings', () => {
    const result = upsertManagedBlock('# Top\r\n\r\nNotes\r\n', block);
    expect(result).toContain('\r\n');
    expect(result.replace(/\r\n/g, '')).not.toContain('\n');
  });

  it('extracts the managed block', () => {
    const doc = upsertManagedBlock('# Top\n', block);
    expect(extractManagedBlock(doc)).toBe(block);
  });
});

describe('appendImportedSection', () => {
  it('inserts above the managed block and demotes headings', () => {
    const doc = upsertManagedBlock('# Top\n', renderManagedBlock([], []));
    const result = appendImportedSection(doc, 'From CLAUDE.md', '# Rules\n\nUse pnpm.');
    expect(result.indexOf('## From CLAUDE.md')).toBeLessThan(result.indexOf(BLOCK_START));
    expect(result).toContain('### Rules');
  });

  it('does not add the same section twice', () => {
    const once = appendImportedSection('# Top\n', 'From GEMINI.md', 'x');
    expect(appendImportedSection(once, 'From GEMINI.md', 'x')).toBe(once);
  });

  it('leaves headings inside code fences alone', () => {
    const result = appendImportedSection('# Top\n', 'From X', '```sh\n# comment\n```');
    expect(result).toContain('# comment');
    expect(result).not.toContain('### comment');
  });
});
