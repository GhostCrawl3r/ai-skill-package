import gradient from 'gradient-string';
import { APP_NAME } from '../constants.js';
import { colorEnabled, GRADIENT, pc } from './theme.js';

// Two-row block font; each glyph is [top, bottom] and rows in a glyph have equal width.
const GLYPHS: Record<string, [string, string]> = {
  A: ['▄▀█', '█▀█'],
  I: ['█', '█'],
  S: ['█▀', '▄█'],
  K: ['█▄▀', '█ █'],
  L: ['█  ', '█▄▄'],
  M: ['█▀▄▀█', '█ ▀ █'],
  T: ['▀█▀', ' █ '],
  E: ['█▀▀', '██▄'],
  R: ['█▀█', '█▀▄'],
  '-': ['▄▄', '  '],
};

export function wordmark(text = 'AI-SKILL-MASTER'): string {
  const top: string[] = [];
  const bottom: string[] = [];
  for (const ch of text.toUpperCase()) {
    const glyph = GLYPHS[ch] ?? [ch, ' '];
    top.push(glyph[0]);
    bottom.push(glyph[1]);
  }
  return `${top.join(' ')}\n${bottom.join(' ')}`;
}

export function renderBanner(version: string, columns = process.stdout.columns ?? 80): string {
  const tagline = 'One AGENTS.md. Every AI tool.';
  if (!colorEnabled || columns < 60) {
    return `${pc.bold(APP_NAME)} ${pc.dim(`v${version}`)}  ${pc.dim(tagline)}`;
  }
  const art = gradient(GRADIENT).multiline(wordmark());
  const indented = art
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n');
  return `\n${indented}\n  ${pc.dim(`v${version}`)}  ${pc.italic(pc.dim(tagline))}\n`;
}
