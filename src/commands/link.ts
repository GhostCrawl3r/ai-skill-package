import { makeCtx, type GlobalOptions } from '../context.js';
import { runSetup } from '../flow.js';
import { detectLinkedTools } from '../links.js';
import { TOOLS } from '../tools.js';
import { out } from '../ui/output.js';
import { pickTools } from './init.js';

export async function linkCommand(opts: GlobalOptions & { tools?: string; all?: boolean }, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Link AI tools');
  const linked = await detectLinkedTools(ctx.root);
  let tools = await pickTools(ctx, opts.tools, opts.all, linked.length ? linked : undefined);
  if (!opts.tools && !opts.all && !ctx.interactive && linked.length) tools = linked;
  const { result } = await runSetup(ctx, { linkTools: tools }, 'Links');
  if (result) out.success(`Linked ${tools.map((t) => TOOLS[t].label).join(', ')}.`);
  if (!nested) out.outro('Done.');
}
