import { describe, expect, it } from 'vitest';
import {
  buildSkillMd,
  deriveDescription,
  readSkillMeta,
  splitFrontmatter,
  stringifyFrontmatter,
  toSkillName,
  truncate,
  validateName,
  validateSkill,
} from '../src/skill-format.js';

describe('frontmatter', () => {
  it('splits YAML frontmatter from the body', () => {
    const { data, body, hasFrontmatter } = splitFrontmatter('---\nname: a\ndescription: b\n---\n\n# Body\n');
    expect(hasFrontmatter).toBe(true);
    expect(data).toEqual({ name: 'a', description: 'b' });
    expect(body.trim()).toBe('# Body');
  });

  it('handles CRLF and BOM', () => {
    const { data } = splitFrontmatter('\uFEFF---\r\nname: a\r\n---\r\nbody');
    expect(data.name).toBe('a');
  });

  it('reports invalid YAML', () => {
    expect(splitFrontmatter('---\nname: [oops\n---\n').error).toMatch(/Invalid YAML/);
  });

  it('round-trips through stringify', () => {
    const md = stringifyFrontmatter({ name: 'x', description: 'Has: a colon' }, 'Body');
    expect(splitFrontmatter(md).data).toEqual({ name: 'x', description: 'Has: a colon' });
  });

  it('reads always-on and default flags from metadata', () => {
    const meta = readSkillMeta('---\nname: r\ndescription: d\nmetadata:\n  always-on: "true"\n  default: "true"\n  category: rules\n---\n', 'r');
    expect(meta).toMatchObject({ name: 'r', alwaysOn: true, isDefault: true, category: 'rules' });
  });
});

describe('validation', () => {
  it('accepts kebab-case names only', () => {
    expect(validateName('grill-me')).toBeUndefined();
    expect(validateName('Grill_Me')).toBeDefined();
    expect(validateName('a--b')).toBeDefined();
    expect(validateName('')).toBeDefined();
    expect(validateName('x'.repeat(65))).toBeDefined();
  });

  it('flags missing fields, mismatched folders and long descriptions', () => {
    expect(validateSkill('no frontmatter', 'x')[0]!.level).toBe('error');
    const issues = validateSkill(`---\nname: other\ndescription: ${'d'.repeat(201)}\n---\nBody`, 'x');
    expect(issues.map((i) => i.message).join(' ')).toMatch(/does not match/);
    expect(issues.map((i) => i.message).join(' ')).toMatch(/201 characters/);
    expect(validateSkill('---\nname: x\n---\nBody', 'x').some((i) => /description/.test(i.message))).toBe(true);
  });

  it('passes a well-formed skill', () => {
    expect(validateSkill('---\nname: x\ndescription: Does x.\n---\nBody', 'x')).toEqual([]);
  });
});

describe('helpers', () => {
  it('converts arbitrary names to kebab-case', () => {
    expect(toSkillName('My Cool_Skill')).toBe('my-cool-skill');
    expect(toSkillName('reviewPR')).toBe('review-pr');
    expect(toSkillName('git/commit')).toBe('git-commit');
  });

  it('truncates on a word boundary with an ellipsis', () => {
    const out = truncate('one two three four five six seven', 20);
    expect(out.length).toBeLessThanOrEqual(20);
    expect(out.endsWith('…')).toBe(true);
  });

  it('derives a description from the first prose line', () => {
    expect(deriveDescription('\n# Title\n\nBody text here.')).toBe('Title');
    expect(deriveDescription('```\ncode\n```\n- **Do** the thing')).toBe('code');
  });

  it('builds a SKILL.md with metadata', () => {
    const md = buildSkillMd({ name: 'r', description: 'd', body: 'b', alwaysOn: true, importedFrom: 'x.mdc' });
    const meta = readSkillMeta(md, 'r');
    expect(meta.alwaysOn).toBe(true);
    expect(md).toContain('imported-from: x.mdc');
  });
});
