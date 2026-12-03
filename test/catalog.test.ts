import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { catalogPayloads, loadCatalog } from '../src/catalog.js';
import { MAX_DESCRIPTION } from '../src/constants.js';
import { validateSkill } from '../src/skill-format.js';

const EXPECTED = [
  'brevity',
  'build',
  'compress-prompt',
  'debug',
  'explain-codebase',
  'grill-me',
  'handoff',
  'humanizer',
  'learn',
  'plan',
  'review',
  'safe-actions',
  'security-review',
  'spec',
  'stay-on-topic',
  'testing',
  'token-efficiency',
];

describe('bundled catalog', async () => {
  const catalog = await loadCatalog();

  it('ships every starter skill', () => {
    expect(catalog.map((s) => s.id)).toEqual(EXPECTED);
  });

  it.each(catalog.map((s) => [s.id, s] as const))('%s is valid with a description of 200 characters or fewer', async (_id, skill) => {
    const md = await fs.readFile(path.join(skill.dir, 'SKILL.md'), 'utf8');
    expect(validateSkill(md, skill.id)).toEqual([]);
    expect(skill.description.length).toBeLessThanOrEqual(MAX_DESCRIPTION);
  });

  it.each(['token-efficiency', 'safe-actions'])('marks %s as an always-on default', (id) => {
    const skill = catalog.find((s) => s.id === id)!;
    expect(skill.alwaysOn).toBe(true);
    expect(skill.isDefault).toBe(true);
  });

  it('pre-selects only the intended skills', () => {
    expect(catalog.filter((s) => s.isDefault).map((s) => s.id)).toEqual(['grill-me', 'handoff', 'humanizer', 'safe-actions', 'token-efficiency']);
  });

  it('rejects unknown skills', async () => {
    await expect(catalogPayloads(['nope'])).rejects.toThrow(/Unknown skill/);
  });
});
