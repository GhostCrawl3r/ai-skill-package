import { convertFile, detectInstructionsFile, detectSkillFolders, findFiles, nameFromFile, type DetectedItem } from './common.js';

export async function detectCopilot(root: string, agentsContent: string | null): Promise<DetectedItem[]> {
  const items = await detectSkillFolders(root, '.github/skills', 'copilot');

  for (const rel of await findFiles(root, '.github/instructions', ['.instructions.md'])) {
    const item = await convertFile(root, rel, {
      tool: 'copilot',
      name: nameFromFile(rel.slice('.github/instructions/'.length), '.instructions.md'),
      kind: 'Copilot instructions',
      alwaysOn: (data) => data.applyTo === '**' || data.applyTo === '**/*',
      fallbackDescription: (data) =>
        typeof data.applyTo === 'string' ? `Instructions for files matching ${data.applyTo}.` : undefined,
    });
    if (item) items.push(item);
  }

  for (const rel of await findFiles(root, '.github/prompts', ['.prompt.md'])) {
    const item = await convertFile(root, rel, {
      tool: 'copilot',
      name: nameFromFile(rel.slice('.github/prompts/'.length), '.prompt.md'),
      kind: 'Copilot prompt',
    });
    if (item) items.push(item);
  }

  const md = await detectInstructionsFile(root, '.github/copilot-instructions.md', 'copilot', agentsContent);
  if (md) items.push(md);
  return items;
}
