import { catalogPayloads, loadCatalog, loadInstalled } from '../catalog.js';
import { makeCtx, type GlobalOptions } from '../context.js';
import { applyPayloadDecisions, resolveSkillConflicts, runSetup } from '../flow.js';
import { truncate } from '../skill-format.js';
import { out } from '../ui/output.js';
import { multiselect } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';

export async function addCommand(names: string[], opts: GlobalOptions & { all?: boolean }, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Add starter skills');
  const catalog = await loadCatalog();
  const installed = new Set((await loadInstalled(ctx.root)).map((s) => s.id));

  let selected = names;
  if (opts.all) selected = catalog.map((s) => s.id);
  if (!selected.length) {
    const available = catalog.filter((s) => !installed.has(s.id));
    if (!ctx.interactive) throw new Error('Name the skills to add, for example `asm add humanizer handoff`, or use --all.');
    if (!available.length) {
      out.success('Every bundled skill is already installed.');
      return;
    }
    selected = await multiselect<string>({
      message: 'Which skills do you want to add?',
      options: available.map((s) => ({
        value: s.id,
        label: s.alwaysOn ? `${s.id} ${theme.dim('[always-on]')}` : s.id,
        hint: truncate(s.description, 70),
      })),
      required: true,
      maxItems: 12,
    });
  }

  let payloads = await catalogPayloads(selected);
  payloads = applyPayloadDecisions(payloads, await resolveSkillConflicts(ctx, payloads));
  const { plan, result } = await runSetup(ctx, { payloads }, 'Skills to add');
  if (result && plan.written.length) {
    out.success(`Added ${plan.written.map((n) => theme.code(n)).join(', ')}. Every linked tool sees them now.`);
  }
  if (!nested) out.outro('Done.');
}
