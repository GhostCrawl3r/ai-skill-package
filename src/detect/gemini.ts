import { detectInstructionsFile, type DetectedItem } from './common.js';

export async function detectGemini(root: string, agentsContent: string | null): Promise<DetectedItem[]> {
  const md = await detectInstructionsFile(root, 'GEMINI.md', 'gemini', agentsContent);
  return md ? [md] : [];
}
