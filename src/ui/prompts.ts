import { TextPrompt } from '@clack/core';
import * as p from '@clack/prompts';
import { MAX_DESCRIPTION } from '../constants.js';
import { pc } from './theme.js';

export class CancelledError extends Error {
  constructor() {
    super('Cancelled.');
    this.name = 'CancelledError';
  }
}

function unwrap<T>(value: T): Exclude<T, symbol> {
  if (p.isCancel(value)) throw new CancelledError();
  return value as Exclude<T, symbol>;
}

export async function select<T>(opts: p.SelectOptions<T>): Promise<T> {
  return unwrap(await p.select<T>(opts));
}

export async function multiselect<T>(opts: p.MultiSelectOptions<T>): Promise<T[]> {
  return unwrap(await p.multiselect<T>(opts));
}

export async function groupMultiselect<T>(opts: p.GroupMultiSelectOptions<T>): Promise<T[]> {
  return unwrap(await p.groupMultiselect<T>(opts));
}

export async function confirm(opts: p.ConfirmOptions): Promise<boolean> {
  return unwrap(await p.confirm(opts));
}

export async function text(opts: p.TextOptions): Promise<string> {
  return unwrap(await p.text(opts));
}

/** A text prompt with a live character counter, used for skill descriptions. */
export async function countedText(opts: {
  message: string;
  placeholder?: string;
  initialValue?: string;
  max?: number;
  hint?: string;
  validate?: (value: string) => string | undefined;
}): Promise<string> {
  const max = opts.max ?? MAX_DESCRIPTION;
  const prompt = new TextPrompt({
    initialUserInput: opts.initialValue,
    placeholder: opts.placeholder,
    validate: (v) => opts.validate?.(v ?? ''),
    render() {
      const len = (this.userInput ?? '').length;
      const ratio = len / max;
      const counter = (ratio > 1 ? pc.red : ratio > 0.8 ? pc.yellow : pc.dim)(`${len}/${max}`);
      const bar = pc.gray(p.S_BAR);
      const title = `${bar}\n${p.symbol(this.state)}  ${opts.message} ${counter}\n`;
      const placeholder = opts.placeholder
        ? `${pc.inverse(opts.placeholder[0] ?? ' ')}${pc.dim(opts.placeholder.slice(1))}`
        : pc.inverse(' ');
      const input = this.userInput ? this.userInputWithCursor : placeholder;
      switch (this.state) {
        case 'error':
          return `${title}${pc.yellow(p.S_BAR)}  ${input}\n${pc.yellow(p.S_BAR_END)}  ${pc.yellow(this.error)}\n`;
        case 'submit':
          return `${title}${bar}  ${pc.dim(this.value ?? '')}`;
        case 'cancel':
          return `${title}${bar}  ${pc.strikethrough(pc.dim(this.value ?? ''))}\n${bar}`;
        default: {
          const warn = len > max ? pc.red(`Over ${max} characters: tools send this with every request.`) : pc.dim(opts.hint ?? '');
          return `${title}${pc.cyan(p.S_BAR)}  ${input}\n${pc.cyan(p.S_BAR_END)}  ${warn}\n`;
        }
      }
    },
  });
  return unwrap(await prompt.prompt()) ?? '';
}
