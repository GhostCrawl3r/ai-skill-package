import path from 'node:path';
import { AGENTS_MD } from '../constants.js';
import { pathKind, readText } from '../fs-safe.js';
import { TOOLS, type ToolId } from '../tools.js';
import { detectClaude } from './claude.js';
import type { DetectedItem } from './common.js';
import { detectCopilot } from './copilot.js';
import { detectCursor } from './cursor.js';
import { detectGemini } from './gemini.js';

export type { DetectedItem } from './common.js';

/**
 * Finds instructions and skills that other tools already use in this repo. Codex needs no
 * detector: it reads AGENTS.md, which is kept and extended in place.
 */
export async function detectExisting(root: string): Promise<DetectedItem[]> {
  const agentsPath = path.join(root, AGENTS_MD);
  const agentsContent = (await pathKind(agentsPath)) === 'file' ? await readText(agentsPath) : null;
  const groups = await Promise.all([
    detectClaude(root, agentsContent),
    detectCursor(root, agentsContent),
    detectCopilot(root, agentsContent),
    detectGemini(root, agentsContent),
  ]);
  return groups.flat();
}

export function summarizeDetected(items: DetectedItem[]): string {
  if (!items.length) return '';
  const byTool = new Map<ToolId, { skills: number; files: string[] }>();
  for (const item of items) {
    const entry = byTool.get(item.tool) ?? { skills: 0, files: [] };
    if (item.skill) entry.skills++;
    else entry.files.push(item.source);
    byTool.set(item.tool, entry);
  }
  return [...byTool.entries()]
    .map(([tool, { skills, files }]) => {
      const parts = [];
      if (skills) parts.push(`${skills} ${TOOLS[tool].label} skill${skills === 1 ? '' : 's'}`);
      parts.push(...files);
      return parts.join(', ');
    })
    .join(', ');
}
