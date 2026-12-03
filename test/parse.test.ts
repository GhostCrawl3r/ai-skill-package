import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { describeSource, parseSource } from '../src/sources/parse.js';

const cwd = path.resolve('/tmp/project');

describe('parseSource', () => {
  it.each([
    ['blader/humanizer', { owner: 'blader', repo: 'humanizer' }],
    ['mattpocock/skills/grill-me', { owner: 'mattpocock', repo: 'skills', subpath: 'grill-me' }],
    ['owner/repo@v1.2.0', { owner: 'owner', repo: 'repo', ref: 'v1.2.0' }],
    ['owner/repo/a/b@main', { owner: 'owner', repo: 'repo', ref: 'main', subpath: 'a/b' }],
    ['github:owner/repo', { owner: 'owner', repo: 'repo' }],
    ['https://github.com/owner/repo', { owner: 'owner', repo: 'repo' }],
    ['https://github.com/owner/repo.git', { owner: 'owner', repo: 'repo' }],
    ['https://github.com/owner/repo/tree/dev/skills/x', { owner: 'owner', repo: 'repo', ref: 'dev', subpath: 'skills/x' }],
    ['https://github.com/owner/repo/blob/main/skills/x/SKILL.md', { owner: 'owner', repo: 'repo', ref: 'main', subpath: 'skills/x' }],
  ])('parses %s', (input, expected) => {
    expect(parseSource(input, cwd)).toMatchObject({ type: 'github', ...expected });
  });

  it.each(['./skills', '../shared/skills', '/abs/path', 'C:\\skills', '~/skills'])('treats %s as a local folder', (input) => {
    expect(parseSource(input, cwd).type).toBe('local');
  });

  it('rejects traversal in subpaths', () => {
    expect(() => parseSource('owner/repo/../../etc', cwd)).toThrow(/Invalid path/);
  });

  it('rejects nonsense', () => {
    expect(() => parseSource('not a source', cwd)).toThrow(/Could not understand/);
    expect(() => parseSource('', cwd)).toThrow(/empty/);
  });

  it('describes sources', () => {
    expect(describeSource(parseSource('o/r/p@x', cwd))).toBe('github.com/o/r/p@x');
  });
});
