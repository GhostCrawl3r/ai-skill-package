import fs from 'node:fs/promises';
import path from 'node:path';
import { STATE_DIR } from './constants.js';
import { moveToBackup, readText, resolveInside, timestamp, writeFileSafe } from './fs-safe.js';
import { createLink, enableGitSymlinks, type LinkResult } from './links.js';
import type { LinkSpec } from './tools.js';

export type Op =
  | { kind: 'write'; path: string; content: string | Buffer; change: 'create' | 'update' }
  | { kind: 'backup'; path: string }
  | { kind: 'rmdir-empty'; path: string }
  | { kind: 'link'; spec: LinkSpec; replace: boolean };

/**
 * A list of filesystem changes that can be previewed (file tree, dry run) before
 * anything touches disk. Applied in a fixed order: backups, writes, then links.
 */
export class ChangeSet {
  readonly ops: Op[] = [];
  readonly warnings: string[] = [];
  constructor(readonly root: string) {}

  backedUp(rel: string): boolean {
    return this.ops.some((op) => op.kind === 'backup' && (rel === op.path || rel.startsWith(`${op.path}/`)));
  }

  backup(rel: string): void {
    if (!this.backedUp(rel)) this.ops.push({ kind: 'backup', path: rel });
  }

  rmdirEmpty(rel: string): void {
    this.ops.push({ kind: 'rmdir-empty', path: rel });
  }

  /** Queues a write unless the file already has exactly this content. */
  async write(rel: string, content: string | Buffer): Promise<void> {
    resolveInside(this.root, rel);
    const previous = this.ops.findIndex((op) => op.kind === 'write' && op.path === rel);
    if (previous !== -1) this.ops.splice(previous, 1);
    const abs = path.join(this.root, rel);
    if (!this.backedUp(rel)) {
      try {
        const existing = await fs.readFile(abs);
        const next = typeof content === 'string' ? Buffer.from(content) : content;
        if (existing.equals(next)) return;
        this.ops.push({ kind: 'write', path: rel, content, change: 'update' });
        return;
      } catch {
        // missing: fall through to create
      }
    }
    this.ops.push({ kind: 'write', path: rel, content, change: 'create' });
  }

  link(spec: LinkSpec, replace = false): void {
    this.ops.push({ kind: 'link', spec, replace });
  }

  get isEmpty(): boolean {
    return this.ops.length === 0;
  }
}

export interface ApplyResult {
  links: { spec: LinkSpec; result: LinkResult }[];
  backups: string[];
  backupStamp: string;
  gitSymlinks: boolean;
}

export async function applyChanges(cs: ChangeSet, stamp = timestamp()): Promise<ApplyResult> {
  const result: ApplyResult = { links: [], backups: [], backupStamp: stamp, gitSymlinks: false };
  const order: Op['kind'][] = ['backup', 'rmdir-empty', 'write', 'link'];
  const ops = [...cs.ops].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));

  for (const op of ops) {
    switch (op.kind) {
      case 'backup':
        result.backups.push(await moveToBackup(cs.root, op.path, stamp));
        break;
      case 'rmdir-empty': {
        const abs = resolveInside(cs.root, op.path);
        try {
          if ((await fs.readdir(abs)).length === 0) await fs.rmdir(abs);
        } catch {
          // already gone
        }
        break;
      }
      case 'write':
        await writeFileSafe(cs.root, op.path, op.content);
        break;
      case 'link':
        result.links.push({ spec: op.spec, result: await createLink(cs.root, op.spec) });
        break;
    }
  }

  if (result.links.some((l) => l.result === 'symlink')) result.gitSymlinks = await enableGitSymlinks(cs.root);
  return result;
}

/** Ensures backups never get committed by accident. */
export async function queueGitignoreEntry(cs: ChangeSet): Promise<void> {
  const entry = `${STATE_DIR}/`;
  const existing = (await readText(path.join(cs.root, '.gitignore'))) ?? '';
  if (existing.split(/\r?\n/).some((l) => l.trim() === entry || l.trim() === STATE_DIR)) return;
  const sep = existing && !existing.endsWith('\n') ? '\n' : '';
  await cs.write('.gitignore', `${existing}${sep}${entry}\n`);
}
