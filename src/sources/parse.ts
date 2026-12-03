import { existsSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export interface GitHubSource {
  type: 'github';
  owner: string;
  repo: string;
  ref?: string;
  subpath?: string;
  raw: string;
}

export interface LocalSource {
  type: 'local';
  path: string;
  raw: string;
}

export type Source = GitHubSource | LocalSource;

const SEGMENT = /^[A-Za-z0-9_.-]+$/;

function cleanSubpath(parts: string[]): string | undefined {
  const sub = parts.filter(Boolean).join('/');
  if (!sub) return undefined;
  if (sub.split('/').some((p) => p === '..' || p === '.')) throw new Error(`Invalid path in source: ${sub}`);
  return sub;
}

function isLocalLike(input: string): boolean {
  return (
    input.startsWith('.') ||
    input.startsWith('/') ||
    input.startsWith('~') ||
    input.startsWith('file:') ||
    /^[A-Za-z]:[\\/]/.test(input) ||
    input.startsWith('\\\\')
  );
}

/**
 * Accepts `owner/repo`, `owner/repo/path/to/skill`, `owner/repo@ref`, `github:owner/repo`,
 * `https://github.com/owner/repo[/tree/<ref>/<path>]`, or a local folder.
 */
export function parseSource(input: string, cwd = process.cwd()): Source {
  const raw = input.trim();
  if (!raw) throw new Error('Source is empty.');

  if (isLocalLike(raw)) {
    let p = raw.replace(/^file:(\/\/)?/, '');
    if (p.startsWith('~')) p = path.join(os.homedir(), p.slice(1));
    return { type: 'local', path: path.resolve(cwd, p), raw };
  }

  const url = /^(?:https?:\/\/)?(?:www\.)?github\.com\/(.+)$/i.exec(raw);
  if (url) {
    const parts = url[1]!.replace(/\.git$/, '').replace(/[?#].*$/, '').split('/').filter(Boolean);
    const [owner, repo, kind, ref, ...rest] = parts;
    if (!owner || !repo || !SEGMENT.test(owner) || !SEGMENT.test(repo)) throw new Error(`Not a GitHub repository URL: ${raw}`);
    if (kind === 'tree' || kind === 'blob') {
      const sub = cleanSubpath(rest);
      return { type: 'github', owner, repo: repo.replace(/\.git$/, ''), ref, subpath: kind === 'blob' ? sub && path.posix.dirname(sub) : sub, raw };
    }
    return { type: 'github', owner, repo: repo.replace(/\.git$/, ''), raw };
  }

  const shorthand = raw.replace(/^github:/i, '');
  const at = shorthand.lastIndexOf('@');
  const spec = at > 0 ? shorthand.slice(0, at) : shorthand;
  const ref = at > 0 ? shorthand.slice(at + 1) : undefined;
  const [owner, repo, ...rest] = spec.split('/');
  if (owner && repo && SEGMENT.test(owner) && SEGMENT.test(repo) && (!ref || /^[\w./-]+$/.test(ref))) {
    if (!raw.startsWith('github:') && existsSync(path.resolve(cwd, raw))) return { type: 'local', path: path.resolve(cwd, raw), raw };
    return { type: 'github', owner, repo: repo.replace(/\.git$/, ''), ref, subpath: cleanSubpath(rest), raw };
  }

  if (existsSync(path.resolve(cwd, raw))) return { type: 'local', path: path.resolve(cwd, raw), raw };
  throw new Error(`Could not understand source "${raw}". Use owner/repo, a GitHub URL, or a local folder.`);
}

export function describeSource(src: Source): string {
  if (src.type === 'local') return src.path;
  return `github.com/${src.owner}/${src.repo}${src.subpath ? `/${src.subpath}` : ''}${src.ref ? `@${src.ref}` : ''}`;
}
