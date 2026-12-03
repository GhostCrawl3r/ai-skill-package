import { convertFile, detectInstructionsFile, detectSkillFolders, findFiles, nameFromFile, type DetectedItem } from './common.js';

function globsOf(data: Record<string, unknown>): string | undefined {
  const g = data.globs;
  if (Array.isArray(g)) return g.join(', ');
  return typeof g === 'string' && g.trim() ? g : undefined;
}

export async function detectCursor(root: string, agentsContent: string | null): Promise<DetectedItem[]> {
  const items = await detectSkillFolders(root, '.cursor/skills', 'cursor');

  for (const rel of await findFiles(root, '.cursor/rules', ['.mdc', '.md'])) {
    const base = rel.slice('.cursor/rules/'.length);
    const item = await convertFile(root, rel, {
      tool: 'cursor',
      name: nameFromFile(base, base.toLowerCase().endsWith('.mdc') ? '.mdc' : '.md'),
      kind: 'Cursor rule',
      alwaysOn: (data) => data.alwaysApply === true || String(data.alwaysApply) === 'true',
      fallbackDescription: (data) => {
        const globs = globsOf(data);
        return globs ? `Rules for files matching ${globs}.` : undefined;
      },
    });
    if (item) items.push(item);
  }

  const legacy = await detectInstructionsFile(root, '.cursorrules', 'cursor', agentsContent);
  if (legacy) items.push(legacy);
  return items;
}
