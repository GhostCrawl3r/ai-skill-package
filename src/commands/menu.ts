import { existsSync } from 'node:fs';
import path from 'node:path';
import { loadInstalled } from '../catalog.js';
import { AGENTS_MD, VERSION } from '../constants.js';
import { makeCtx, type GlobalOptions } from '../context.js';
import { detectExisting, summarizeDetected } from '../detect/index.js';
import { detectLinkedTools } from '../links.js';
import { TOOLS } from '../tools.js';
import { renderBanner } from '../ui/banner.js';
import { out } from '../ui/output.js';
import { CancelledError, select } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';
import { addCommand } from './add.js';
import { doctorCommand } from './doctor.js';
import { importCommand } from './import.js';
import { initCommand } from './init.js';
import { linkCommand } from './link.js';
import { listCommand } from './list.js';
import { newCommand } from './new.js';
import { updateCommand } from './update.js';

type Action = 'init' | 'add' | 'new' | 'import' | 'update' | 'list' | 'doctor' | 'link' | 'exit';

export async function projectStatus(root: string): Promise<string> {
  const hasAgents = existsSync(path.join(root, AGENTS_MD));
  const [installed, linked, detected] = await Promise.all([loadInstalled(root), detectLinkedTools(root), detectExisting(root)]);
  const parts: string[] = [];
  if (!hasAgents && !installed.length) parts.push('not set up yet');
  else parts.push(`${installed.length} skill${installed.length === 1 ? '' : 's'}`);
  if (linked.length) parts.push(`linked: ${linked.map((t) => TOOLS[t].label).join(', ')}`);
  if (detected.length) parts.push(`existing repo: found ${summarizeDetected(detected)}`);
  return parts.join(theme.dim(' · '));
}

export async function menuCommand(opts: GlobalOptions): Promise<void> {
  const ctx = makeCtx(opts);
  console.log(renderBanner(VERSION));
  out.intro(path.basename(ctx.root));

  for (;;) {
    out.message(theme.dim(await projectStatus(ctx.root)));
    const setUp = existsSync(path.join(ctx.root, AGENTS_MD));
    let action: Action;
    try {
      action = await select<Action>({
        message: 'What do you want to do?',
        initialValue: setUp ? 'new' : 'init',
        options: [
          { value: 'init', label: setUp ? 'Set up again' : 'Set up this project', hint: 'AGENTS.md, .agents/skills, links' },
          { value: 'add', label: 'Add starter skills', hint: 'from the bundled catalog' },
          { value: 'new', label: 'Create a new skill', hint: 'guided template' },
          { value: 'import', label: 'Import skills', hint: 'GitHub repo, URL or folder' },
          { value: 'update', label: 'Update skills', hint: 'new starter skills and upstream changes, diff first' },
          { value: 'list', label: 'List skills' },
          { value: 'doctor', label: 'Check links and skills', hint: 'doctor' },
          { value: 'link', label: 'Relink AI tools' },
          { value: 'exit', label: 'Exit' },
        ],
      });
    } catch (err) {
      if (err instanceof CancelledError) action = 'exit';
      else throw err;
    }
    if (action === 'exit') break;

    try {
      switch (action) {
        case 'init':
          await initCommand(opts, true);
          break;
        case 'add':
          await addCommand([], opts, true);
          break;
        case 'new':
          await newCommand(undefined, opts, true);
          break;
        case 'import':
          await importCommand(undefined, opts, true);
          break;
        case 'update':
          await updateCommand([], opts, true);
          break;
        case 'list':
          await listCommand(opts, true);
          break;
        case 'doctor':
          await doctorCommand(opts, true);
          break;
        case 'link':
          await linkCommand(opts, true);
          break;
      }
    } catch (err) {
      if (err instanceof CancelledError) out.info('Cancelled. Back to the menu.');
      else out.error((err as Error).message);
    }
  }
  out.outro('Bye.');
}
