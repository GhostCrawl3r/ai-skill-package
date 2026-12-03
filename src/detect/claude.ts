import { convertFile, detectInstructionsFile, detectSkillFolders, findFiles, nameFromFile, type DetectedItem } from './common.js';

export async function detectClaude(root: string, agentsContent: string | null): Promise<DetectedItem[]> {
  const items = await detectSkillFolders(root, '.claude/skills', 'claude');

  for (const rel of await findFiles(root, '.claude/commands', ['.md'])) {
    const item = await convertFile(root, rel, {
      tool: 'claude',
      name: nameFromFile(rel.slice('.claude/commands/'.length), '.md'),
      kind: 'slash command',
      keep: ['allowed-tools', 'argument-hint'],
    });
    if (item) items.push(item);
  }

  const md = await detectInstructionsFile(root, 'CLAUDE.md', 'claude', agentsContent);
  if (md) items.push(md);
  return items;
}
