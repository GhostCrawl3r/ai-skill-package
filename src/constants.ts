import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const APP_NAME = 'AI-Skill-Master';
export const PKG_NAME = 'ai-skill-master';

export const AGENTS_MD = 'AGENTS.md';
export const AGENTS_DIR = '.agents';
export const SKILLS_DIR = '.agents/skills';
export const LOCK_FILE = '.agents/skills-lock.json';
export const STATE_DIR = '.ai-skill-master';
export const BACKUP_DIR = '.ai-skill-master/backup';

export const BLOCK_START = '<!-- ai-skill-master:start -->';
export const BLOCK_END = '<!-- ai-skill-master:end -->';

export const MAX_DESCRIPTION = 200;
export const MAX_ARCHIVE_BYTES = 10 * 1024 * 1024;
export const MAX_FILE_BYTES = 1024 * 1024;

/** Works from both `src/` (tests) and the bundled `dist/cli.js`. */
export const TEMPLATES_DIR = fileURLToPath(new URL('../templates/', import.meta.url));

export const VERSION: string = (() => {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    return String(pkg.version);
  } catch {
    return '0.0.0';
  }
})();
