import { isCI } from '@clack/prompts';
import pc from 'picocolors';

export { pc };

export const colorEnabled = pc.isColorSupported && !process.env.NO_COLOR;

export const GRADIENT = ['#7F5AF0', '#2CB67D', '#00B4D8'];

export const theme = {
  brand: (s: string) => (colorEnabled ? pc.bold(pc.magenta(s)) : s),
  accent: (s: string) => pc.cyan(s),
  ok: (s: string) => pc.green(s),
  warn: (s: string) => pc.yellow(s),
  err: (s: string) => pc.red(s),
  dim: (s: string) => pc.dim(s),
  code: (s: string) => pc.cyan(s),
  bold: (s: string) => pc.bold(s),
};

/** Prompts are only shown on a real terminal; CI and pipes use flags and defaults. */
export function canPrompt(): boolean {
  return Boolean(process.stdin.isTTY && process.stdout.isTTY) && !isCI() && !process.env.CI;
}

const ANSI_RE = /\u001b\[[0-9;]*m/g;
export function visibleWidth(s: string): number {
  return [...s.replace(ANSI_RE, '')].length;
}
