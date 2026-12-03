import { loadCatalog, loadInstalled } from '../catalog.js';
import { makeCtx, type GlobalOptions } from '../context.js';
import { readLock } from '../sources/lock.js';
import { truncate } from '../skill-format.js';
import { out } from '../ui/output.js';
import { theme, visibleWidth } from '../ui/theme.js';

interface Row {
  name: string;
  status: 'installed' | 'available';
  source: string;
  alwaysOn: boolean;
  description: string;
}

export async function listRows(root: string): Promise<Row[]> {
  const [catalog, installed, lock] = await Promise.all([loadCatalog(), loadInstalled(root), readLock(root)]);
  const rows: Row[] = [];
  const installedIds = new Set(installed.map((s) => s.id));
  for (const s of installed) {
    const locked = lock.skills[s.id];
    const bundled = catalog.some((c) => c.id === s.id);
    rows.push({
      name: s.id,
      status: 'installed',
      source: locked ? `imported: ${locked.source}` : bundled ? 'bundled' : 'local',
      alwaysOn: s.alwaysOn,
      description: s.description,
    });
  }
  for (const s of catalog) {
    if (!installedIds.has(s.id)) {
      rows.push({ name: s.id, status: 'available', source: 'bundled', alwaysOn: s.alwaysOn, description: s.description });
    }
  }
  return rows;
}

export async function listCommand(opts: GlobalOptions & { json?: boolean }, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  const rows = await listRows(ctx.root);
  if (opts.json) {
    process.stdout.write(`${JSON.stringify(rows, null, 2)}\n`);
    return;
  }
  if (!nested) out.intro('Skills');
  const nameWidth = Math.max(...rows.map((r) => r.name.length), 4) + 2;
  const fmt = (r: Row): string => {
    const mark = r.status === 'installed' ? theme.ok('●') : theme.dim('○');
    const name = r.status === 'installed' ? theme.bold(r.name) : r.name;
    const pad = ' '.repeat(Math.max(1, nameWidth - visibleWidth(r.name)));
    const tags = [r.alwaysOn ? theme.accent('always-on') : '', theme.dim(r.source)].filter(Boolean).join(theme.dim(' · '));
    const width = Math.max(40, Math.min(100, (process.stdout.columns ?? 80) - 16));
    return `${mark} ${name}${pad}${tags}\n    ${theme.dim(truncate(r.description, width))}`;
  };
  const installed = rows.filter((r) => r.status === 'installed');
  const available = rows.filter((r) => r.status === 'available');
  if (installed.length) out.note(installed.map(fmt).join('\n'), `Installed (${installed.length})`);
  else out.info('No skills installed yet.');
  if (available.length) out.note(available.map(fmt).join('\n'), `Available to add (${available.length})`);
  if (!nested) out.outro(`Add with ${theme.code('asm add <name>')} · create with ${theme.code('asm new')}`);
}
