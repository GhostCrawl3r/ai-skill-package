import { AGENTS_MD, SKILLS_DIR } from './constants.js';

export type ToolId = 'claude' | 'cursor' | 'copilot' | 'gemini' | 'codex';

export interface LinkSpec {
  tool: ToolId;
  /** Link path, relative to the project root. */
  path: string;
  /** Link target, relative to the project root. */
  target: string;
  type: 'file' | 'dir';
  /** Content written instead of a file symlink when the OS refuses to create one. */
  stub?: string;
}

export interface ToolDef {
  id: ToolId;
  label: string;
  links: LinkSpec[];
  /** Human summary of what the tool reads, for prompts and the summary panel. */
  reads: string;
  tryIt: string;
}

const CLAUDE_STUB = '@AGENTS.md\n';
const GEMINI_STUB = '@AGENTS.md\n';
const COPILOT_STUB =
  '<!-- ai-skill-master stub: Windows could not create a symlink, so this file points to AGENTS.md instead. -->\n' +
  'Follow the agent instructions in [AGENTS.md](../AGENTS.md) and the skills in `.agents/skills/`.\n';

export const TOOLS: Record<ToolId, ToolDef> = {
  claude: {
    id: 'claude',
    label: 'Claude Code',
    reads: 'CLAUDE.md, .claude/skills',
    tryIt: 'type `/` to see your skills, e.g. `/grill-me`',
    links: [
      { tool: 'claude', path: 'CLAUDE.md', target: AGENTS_MD, type: 'file', stub: CLAUDE_STUB },
      { tool: 'claude', path: '.claude/skills', target: SKILLS_DIR, type: 'dir' },
    ],
  },
  cursor: {
    id: 'cursor',
    label: 'Cursor',
    reads: 'AGENTS.md, .cursor/skills',
    tryIt: 'ask for a skill by name, e.g. "use the handoff skill"',
    links: [{ tool: 'cursor', path: '.cursor/skills', target: SKILLS_DIR, type: 'dir' }],
  },
  copilot: {
    id: 'copilot',
    label: 'GitHub Copilot',
    reads: '.github/copilot-instructions.md, .github/skills',
    tryIt: 'in agent mode, ask "use the humanizer skill"',
    links: [
      { tool: 'copilot', path: '.github/copilot-instructions.md', target: AGENTS_MD, type: 'file', stub: COPILOT_STUB },
      { tool: 'copilot', path: '.github/skills', target: SKILLS_DIR, type: 'dir' },
    ],
  },
  gemini: {
    id: 'gemini',
    label: 'Gemini CLI',
    reads: 'GEMINI.md',
    tryIt: 'run `/memory show` to confirm AGENTS.md is loaded',
    links: [{ tool: 'gemini', path: 'GEMINI.md', target: AGENTS_MD, type: 'file', stub: GEMINI_STUB }],
  },
  codex: {
    id: 'codex',
    label: 'OpenAI Codex',
    reads: 'AGENTS.md, .agents/skills (natively, no links needed)',
    tryIt: 'run `/skills` to list the skills it found',
    links: [],
  },
};

export const TOOL_IDS = Object.keys(TOOLS) as ToolId[];

export function parseTools(value: string | undefined): ToolId[] | undefined {
  if (value === undefined) return undefined;
  const ids = value
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (ids.length === 1 && ids[0] === 'all') return [...TOOL_IDS];
  const unknown = ids.filter((id) => !(id in TOOLS));
  if (unknown.length) throw new Error(`Unknown tool(s): ${unknown.join(', ')}. Use: ${TOOL_IDS.join(', ')}.`);
  return ids as ToolId[];
}

export function allLinkSpecs(tools: ToolId[]): LinkSpec[] {
  return tools.flatMap((t) => TOOLS[t].links);
}
