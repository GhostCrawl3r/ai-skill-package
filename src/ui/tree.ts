import type { ChangeSet } from '../changes.js';
import { theme } from './theme.js';

export type TreeTag = 'new' | 'update' | 'link' | 'backup' | 'remove-empty';

interface Node {
  children: Map<string, Node>;
  tag?: TreeTag;
  note?: string;
}

const TAG_STYLE: Record<TreeTag, (s: string) => string> = {
  new: theme.ok,
  update: theme.warn,
  link: theme.accent,
  backup: theme.warn,
  'remove-empty': theme.dim,
};

const TAG_LABEL: Record<TreeTag, string> = {
  new: '+ new',
  update: '~ update',
  link: '-> link to',
  backup: '! moved to backup',
  'remove-empty': '- empty folder',
};

export interface TreeEntry {
  path: string;
  tag: TreeTag;
  note?: string;
}

export function changeSetEntries(cs: ChangeSet): TreeEntry[] {
  return cs.ops.map((op): TreeEntry => {
    switch (op.kind) {
      case 'write':
        return { path: op.path, tag: op.change === 'create' ? 'new' : 'update' };
      case 'backup':
        return { path: op.path, tag: 'backup' };
      case 'rmdir-empty':
        return { path: op.path, tag: 'remove-empty' };
      case 'link':
        return { path: op.spec.path, tag: 'link', note: op.spec.target };
    }
  });
}

/** Renders paths as a tree, e.g. `├── .agents/` with colored change tags. */
export function renderTree(entries: TreeEntry[]): string {
  const root: Node = { children: new Map() };
  for (const entry of entries) {
    let node = root;
    for (const part of entry.path.split('/')) {
      if (!node.children.has(part)) node.children.set(part, { children: new Map() });
      node = node.children.get(part)!;
    }
    // A backup or link replaces whatever was planned at that path before.
    if (entry.tag === 'link' && node.tag === 'backup') {
      node.tag = 'link';
      node.note = `${entry.note} (original backed up)`;
    } else if (entry.tag === 'new' && node.tag === 'backup' && node.children.size === 0) {
      node.tag = 'update';
      node.note = 'original backed up';
    } else if (!node.tag || entry.tag === 'link') {
      node.tag = entry.tag;
      node.note = entry.note;
    }
  }

  const lines: string[] = [];
  const walk = (node: Node, prefix: string): void => {
    const kids = [...node.children.entries()].sort(([a, an], [b, bn]) => {
      const aDir = an.children.size > 0 ? 0 : 1;
      const bDir = bn.children.size > 0 ? 0 : 1;
      return aDir - bDir || a.localeCompare(b);
    });
    kids.forEach(([name, child], i) => {
      const last = i === kids.length - 1;
      const branch = theme.dim(last ? '└── ' : '├── ');
      const isDir = child.children.size > 0;
      const label = isDir ? theme.bold(`${name}/`) : name;
      const tag = child.tag ? ` ${TAG_STYLE[child.tag](TAG_LABEL[child.tag])}` : '';
      const note = !child.note ? '' : theme.dim(child.tag === 'link' ? ` ${child.note}` : ` (${child.note})`);
      lines.push(`${prefix}${branch}${label}${tag}${note}`);
      if (isDir && child.tag !== 'backup') walk(child, prefix + theme.dim(last ? '    ' : '│   '));
    });
  };
  walk(root, '');
  return lines.join('\n');
}
