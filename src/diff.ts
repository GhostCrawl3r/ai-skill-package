import type { FileMap } from './fs-safe.js';
import { theme } from './ui/theme.js';

type Line = { op: ' ' | '+' | '-'; text: string };

/** Line diff via longest common subsequence; fine for SKILL.md-sized files. */
export function lineDiff(a: string, b: string): Line[] {
  const x = a.replace(/\r\n/g, '\n').split('\n');
  const y = b.replace(/\r\n/g, '\n').split('\n');
  if (x.length * y.length > 4_000_000) {
    return [...x.map((text) => ({ op: '-' as const, text })), ...y.map((text) => ({ op: '+' as const, text }))];
  }
  const dp: number[][] = Array.from({ length: x.length + 1 }, () => new Array<number>(y.length + 1).fill(0));
  for (let i = x.length - 1; i >= 0; i--) {
    for (let j = y.length - 1; j >= 0; j--) {
      dp[i]![j] = x[i] === y[j] ? dp[i + 1]![j + 1]! + 1 : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const out: Line[] = [];
  let i = 0;
  let j = 0;
  while (i < x.length && j < y.length) {
    if (x[i] === y[j]) {
      out.push({ op: ' ', text: x[i]! });
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) out.push({ op: '-', text: x[i++]! });
    else out.push({ op: '+', text: y[j++]! });
  }
  while (i < x.length) out.push({ op: '-', text: x[i++]! });
  while (j < y.length) out.push({ op: '+', text: y[j++]! });
  return out;
}

export function renderDiff(a: string, b: string, context = 2, maxLines = 80): string {
  const lines = lineDiff(a, b);
  const keep = new Set<number>();
  lines.forEach((l, idx) => {
    if (l.op !== ' ') for (let k = Math.max(0, idx - context); k <= Math.min(lines.length - 1, idx + context); k++) keep.add(k);
  });
  const out: string[] = [];
  let last = -1;
  for (const idx of [...keep].sort((p, q) => p - q)) {
    if (last !== -1 && idx > last + 1) out.push(theme.dim('  …'));
    const l = lines[idx]!;
    out.push(l.op === '+' ? theme.ok(`+ ${l.text}`) : l.op === '-' ? theme.err(`- ${l.text}`) : theme.dim(`  ${l.text}`));
    last = idx;
  }
  if (out.length > maxLines) return [...out.slice(0, maxLines), theme.dim(`  … ${out.length - maxLines} more lines`)].join('\n');
  return out.join('\n') || theme.dim('  (no text changes)');
}

export function fileChanges(before: FileMap, after: FileMap): { added: string[]; removed: string[]; changed: string[] } {
  const added = Object.keys(after).filter((f) => !(f in before));
  const removed = Object.keys(before).filter((f) => !(f in after));
  const changed = Object.keys(after).filter((f) => f in before && !before[f]!.equals(after[f]!));
  return { added, removed, changed };
}
