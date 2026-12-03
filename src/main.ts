import { cancel } from '@clack/prompts';
import { Command, Option } from 'commander';
import { addCommand } from './commands/add.js';
import { doctorCommand } from './commands/doctor.js';
import { importCommand } from './commands/import.js';
import { initCommand } from './commands/init.js';
import { linkCommand } from './commands/link.js';
import { listCommand } from './commands/list.js';
import { menuCommand } from './commands/menu.js';
import { newCommand } from './commands/new.js';
import { updateCommand } from './commands/update.js';
import { APP_NAME, VERSION } from './constants.js';
import { TOOL_IDS } from './tools.js';
import { out } from './ui/output.js';
import { CancelledError } from './ui/prompts.js';
import { canPrompt } from './ui/theme.js';

function globals(cmd: Command, { write = true } = {}): Command {
  cmd.option('-C, --cwd <dir>', 'project folder (default: current directory)');
  if (write) {
    cmd
      .option('-y, --yes', 'skip prompts and confirmations; use flags and defaults')
      .option('--dry-run', 'show what would change without writing anything')
      .option('-f, --force', 'replace conflicting skills and back up real files that block links');
  }
  return cmd;
}

export function buildProgram(): Command {
  const program = new Command()
    .name('ai-skill-master')
    .description(`${APP_NAME}: one AGENTS.md and one .agents/skills folder for Claude, Cursor, Copilot, Gemini and Codex.`)
    .version(VERSION, '-v, --version')
    .enablePositionalOptions()
    .showHelpAfterError()
    .configureHelp({ sortSubcommands: false });

  globals(program).action(async (opts) => {
    if (!canPrompt() || opts.yes) {
      program.outputHelp();
      return;
    }
    await menuCommand(opts);
  });

  globals(
    program
      .command('init')
      .description('set up AGENTS.md, .agents/skills and tool links; migrates existing tool files')
      .option('-a, --all', 'every starter skill, every tool, migrate everything')
      .option('-s, --skills <names>', 'comma-separated starter skills, or "all"')
      .addOption(new Option('-t, --tools <ids>', `comma-separated tools: ${TOOL_IDS.join(', ')} or "all"`))
      .option('--no-migrate', 'do not bring in existing Claude, Cursor, Copilot or Gemini files'),
  ).action((opts) => initCommand(opts));

  globals(
    program
      .command('add')
      .description('add starter skills from the bundled catalog')
      .argument('[skills...]', 'skill names, e.g. humanizer handoff')
      .option('-a, --all', 'add every bundled skill'),
  ).action((skills: string[], opts) => addCommand(skills, opts));

  globals(
    program
      .command('new')
      .description('create a new skill from a guided template')
      .argument('[name]', 'kebab-case skill name')
      .option('-d, --description <text>', 'what the skill does and when to use it (200 characters or fewer)')
      .option('-k, --kind <kind>', 'basic, workflow, rule or scripts')
      .option('--sections <ids>', 'optional sections: examples, when-not, io, verify')
      .option('--category <name>', 'catalog category'),
  ).action((name: string | undefined, opts) => newCommand(name, opts));

  globals(
    program
      .command('import')
      .description('import skills from GitHub, a URL or a folder; --local migrates this repo')
      .argument('[source]', 'owner/repo, owner/repo/path, owner/repo@ref, GitHub URL, or folder')
      .option('-l, --local', "migrate this repo's existing Claude, Cursor, Copilot and Gemini files")
      .option('-s, --skills <names>', 'comma-separated skills to import from the source')
      .option('-a, --all', 'import every skill found'),
  ).action((source: string | undefined, opts) => importCommand(source, opts));

  globals(
    program
      .command('update')
      .description('update starter and imported skills (diff first), offer new starter skills, refresh AGENTS.md')
      .argument('[skills...]', 'skills to update (default: all)')
      .option('--new [skills]', 'also install starter skills added since your version, or only the comma-separated ones given'),
  ).action((skills: string[], opts) => updateCommand(skills, opts));

  globals(
    program.command('list').description('show installed and available skills').option('--json', 'machine-readable output'),
    { write: false },
  ).action((opts) => listCommand(opts));

  globals(
    program
      .command('link')
      .description('create or repair the links from each tool to AGENTS.md and .agents/skills')
      .addOption(new Option('-t, --tools <ids>', `comma-separated tools: ${TOOL_IDS.join(', ')} or "all"`))
      .option('-a, --all', 'link every tool'),
  ).action((opts) => linkCommand(opts));

  globals(
    program.command('doctor').description('check links, skills and AGENTS.md; --fix repairs what it can').option('--fix', 'repair broken links and refresh AGENTS.md'),
  ).action((opts) => doctorCommand(opts));

  return program;
}

export async function run(argv: string[]): Promise<void> {
  try {
    await buildProgram().parseAsync(argv);
  } catch (err) {
    if (err instanceof CancelledError) {
      cancel('Cancelled. Nothing else was changed.');
      process.exitCode = 0;
      return;
    }
    out.error((err as Error).message);
    if (process.env.DEBUG) console.error(err);
    process.exitCode = 1;
  }
}
