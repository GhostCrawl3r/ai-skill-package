import { existsSync, statSync } from 'node:fs';
import path from 'node:path';
import { canPrompt } from './ui/theme.js';

export interface GlobalOptions {
  cwd?: string;
  yes?: boolean;
  dryRun?: boolean;
  force?: boolean;
}

export interface Ctx {
  root: string;
  /** True when prompts can be shown: a real terminal, not CI, and no --yes. */
  interactive: boolean;
  yes: boolean;
  dryRun: boolean;
  force: boolean;
  /** Set when a command runs from the main menu, so it skips its own intro. */
  nested?: boolean;
}

export function makeCtx(opts: GlobalOptions, nested = false): Ctx {
  const root = path.resolve(opts.cwd ?? process.cwd());
  if (!existsSync(root) || !statSync(root).isDirectory()) throw new Error(`Project folder not found: ${root}`);
  return {
    root,
    interactive: canPrompt() && !opts.yes,
    yes: Boolean(opts.yes),
    dryRun: Boolean(opts.dryRun),
    force: Boolean(opts.force),
    nested,
  };
}

export function parseList(value: string | undefined): string[] | undefined {
  if (value === undefined) return undefined;
  return value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}
