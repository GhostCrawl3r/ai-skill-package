import { execFile } from 'node:child_process';
import { existsSync, realpathSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { isInside, pathKind, readText, removeLink, resolveInside } from './fs-safe.js';
import { TOOL_IDS, TOOLS, type LinkSpec, type ToolId } from './tools.js';

export type LinkState = 'ok' | 'stub' | 'missing' | 'wrong-link' | 'broken-link' | 'conflict-file' | 'conflict-dir';
export type LinkResult = 'symlink' | 'junction' | 'stub' | 'unchanged';

/** Indirection so tests can simulate Windows refusing symlinks (EPERM). */
export const linkDeps = {
  symlink: (target: string, p: string, type?: 'file' | 'dir' | 'junction') => fs.symlink(target, p, type),
  platform: process.platform as NodeJS.Platform,
};

export class LinkConflictError extends Error {
  constructor(public spec: LinkSpec) {
    super(`"${spec.path}" already exists and is not a link. Back it up first or run with --force.`);
    this.name = 'LinkConflictError';
  }
}

function samePath(a: string, b: string): boolean {
  return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

export async function inspectLink(root: string, spec: LinkSpec): Promise<LinkState> {
  const abs = path.join(root, spec.path);
  const kind = await pathKind(abs);
  if (kind === 'missing') return 'missing';
  if (kind === 'symlink') {
    try {
      const real = realpathSync(abs);
      const target = realpathSync(path.join(root, spec.target));
      return samePath(real, target) ? 'ok' : 'wrong-link';
    } catch {
      return 'broken-link';
    }
  }
  if (kind === 'file') {
    if (spec.stub && (await readText(abs))?.replace(/\r\n/g, '\n') === spec.stub) return 'stub';
    return 'conflict-file';
  }
  return 'conflict-dir';
}

function isPermissionError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException)?.code;
  return code === 'EPERM' || code === 'EACCES' || code === 'ENOTSUP';
}

export async function createLink(root: string, spec: LinkSpec): Promise<LinkResult> {
  const state = await inspectLink(root, spec);
  if (state === 'ok' || state === 'stub') return 'unchanged';
  if (state === 'conflict-file' || state === 'conflict-dir') throw new LinkConflictError(spec);

  const abs = resolveInside(root, spec.path);
  const targetAbs = resolveInside(root, spec.target);
  if (!isInside(root, targetAbs)) throw new Error(`Link target ${spec.target} escapes the project.`);
  if (state === 'wrong-link' || state === 'broken-link') await removeLink(abs);
  await fs.mkdir(path.dirname(abs), { recursive: true });
  const rel = path.relative(path.dirname(abs), targetAbs);

  if (spec.type === 'dir') {
    try {
      await linkDeps.symlink(rel, abs, 'dir');
      return 'symlink';
    } catch (err) {
      if (linkDeps.platform !== 'win32' || !isPermissionError(err)) throw err;
      // Junctions need no admin rights or Developer Mode, but must use absolute targets.
      await linkDeps.symlink(targetAbs, abs, 'junction');
      return 'junction';
    }
  }

  try {
    await linkDeps.symlink(rel, abs, 'file');
    return 'symlink';
  } catch (err) {
    if (!isPermissionError(err) || !spec.stub) throw err;
    await fs.writeFile(abs, spec.stub);
    return 'stub';
  }
}

/** Tools with at least one of their links already in place. Codex is included when AGENTS.md exists. */
export async function detectLinkedTools(root: string): Promise<ToolId[]> {
  const linked: ToolId[] = [];
  for (const id of TOOL_IDS) {
    const specs = TOOLS[id].links;
    if (specs.length === 0) {
      if (existsSync(path.join(root, 'AGENTS.md'))) linked.push(id);
      continue;
    }
    for (const spec of specs) {
      const state = await inspectLink(root, spec);
      if (state === 'ok' || state === 'stub') {
        linked.push(id);
        break;
      }
    }
  }
  return linked;
}

const execFileP = promisify(execFile);

/** Makes git check symlinks out as links (instead of plain text files) on Windows clones. */
export async function enableGitSymlinks(root: string): Promise<boolean> {
  if (!existsSync(path.join(root, '.git'))) return false;
  try {
    await execFileP('git', ['config', 'core.symlinks', 'true'], { cwd: root });
    return true;
  } catch {
    return false;
  }
}
