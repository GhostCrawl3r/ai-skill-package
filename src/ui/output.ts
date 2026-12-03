import * as p from '@clack/prompts';
import { canPrompt, pc, theme } from './theme.js';

export const out = {
  intro: (title: string) => p.intro(pc.inverse(` ${title} `)),
  outro: (message: string) => p.outro(message),
  step: (message: string) => p.log.step(message),
  info: (message: string) => p.log.info(message),
  success: (message: string) => p.log.success(message),
  warn: (message: string) => p.log.warn(message),
  error: (message: string) => p.log.error(message),
  message: (message: string) => p.log.message(message),
  note: (message: string, title?: string) => p.note(message, title, { format: (l) => l }),
  box: (message: string, title?: string) =>
    p.box(message, title, { contentPadding: 2, rounded: true, formatBorder: (s: string) => theme.accent(s) }),
};

export interface Spinner {
  start(msg: string): void;
  message(msg: string): void;
  stop(msg: string): void;
  error(msg: string): void;
}

/** Animated spinner on a terminal; plain step logs in CI and pipes. */
export function spinner(): Spinner {
  if (canPrompt()) {
    const s = p.spinner();
    return { start: (m) => s.start(m), message: (m) => s.message(m), stop: (m) => s.stop(m), error: (m) => s.error(m) };
  }
  return { start: (m) => p.log.step(m), message: () => {}, stop: (m) => p.log.success(m), error: (m) => p.log.error(m) };
}
