import path from 'node:path';
import { catalogPayloads, loadCatalog, loadInstalled, type SkillInfo, type SkillPayload } from '../catalog.js';
import { PKG_NAME, SKILLS_DIR, VERSION } from '../constants.js';
import { makeCtx, parseList, type Ctx, type GlobalOptions } from '../context.js';
import { fileChanges, renderDiff } from '../diff.js';
import { planWithPrompts, reviewAndApply } from '../flow.js';
import { hashFiles, pathKind, readTree, type FileMap } from '../fs-safe.js';
import { compareVersions, introducedIn, latestPublishedVersion, loadHistory, releasedVersion, type SkillHistory } from '../history.js';
import { renamePayload } from '../setup.js';
import { truncate } from '../skill-format.js';
import { openSource, type OpenedSource } from '../sources/index.js';
import { discoverSkills } from '../sources/discover.js';
import { queueLockWrite, readLock, type LockEntry, type LockFile } from '../sources/lock.js';
import { parseSource } from '../sources/parse.js';
import { out, spinner } from '../ui/output.js';
import { confirm, multiselect } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';

export interface UpdateOptions extends GlobalOptions {
  /** Also install starter skills added since the project's version: `true` for all of them, or a comma-separated list. */
  new?: boolean | string;
}

function groupKey(e: LockEntry): string {
  return e.type === 'local' ? `local:${e.localPath}` : `github:${e.owner}/${e.repo}@${e.ref ?? ''}`;
}

async function upstreamFiles(opened: OpenedSource, entry: LockEntry, name: string): Promise<FileMap | null> {
  const found = await discoverSkills(opened.dir, entry.path || undefined, name).catch(() => []);
  const match = found.find((f) => f.relDir === entry.path) ?? (found.length === 1 ? found[0] : undefined);
  if (!match) return null;
  return renamePayload({ name, files: match.files, origin: entry.source }, name).files;
}

function showDiff(name: string, local: FileMap, next: FileMap, title: string): void {
  const changes = fileChanges(local, next);
  const summary = [
    changes.changed.length ? `changed: ${changes.changed.join(', ')}` : '',
    changes.added.length ? `added: ${changes.added.join(', ')}` : '',
    changes.removed.length ? `removed: ${changes.removed.join(', ')}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  out.note(`${renderDiff(local['SKILL.md']?.toString('utf8') ?? '', next['SKILL.md']?.toString('utf8') ?? '')}\n\n${theme.dim(summary)}`, `${name}: ${title}`);
}

/** Unedited copies update by default; edited ones need a yes (or --force without prompts). */
async function decide(ctx: Ctx, name: string, edited: boolean): Promise<boolean> {
  if (edited) out.warn(`${name} has local edits. Updating replaces them (the old copy goes to backup).`);
  if (ctx.interactive) return confirm({ message: `Update ${name}?`, initialValue: !edited });
  if (edited && !ctx.force) {
    out.warn(`Skipped ${name}; rerun with --force to overwrite your local edits.`);
    return false;
  }
  return true;
}

async function checkCliVersion(): Promise<void> {
  const latest = await latestPublishedVersion();
  if (latest && compareVersions(latest, VERSION) > 0) {
    out.warn(
      `You're running ${PKG_NAME} ${VERSION}, but ${latest} is out, with newer starter skills. ` +
        `Run ${theme.code(`npx ${PKG_NAME}@latest update`)} to update with it.`,
    );
  }
}

interface BundledResult {
  payloads: SkillPayload[];
  upToDate: string[];
  /** Newest release any installed starter skill matches: a lower bound for the version the project was set up with. */
  baseline?: string;
}

async function checkBundled(ctx: Ctx, catalog: SkillInfo[], installed: SkillInfo[], history: SkillHistory, lock: LockFile, wanted: Set<string> | null): Promise<BundledResult> {
  const result: BundledResult = { payloads: [], upToDate: [] };
  for (const skill of installed) {
    const bundled = catalog.find((c) => c.id === skill.id);
    if (!bundled || lock.skills[skill.id]) continue;
    const local = await readTree(skill.dir);
    const localHash = hashFiles(local);
    const from = releasedVersion(history, skill.id, localHash);
    if (from && (!result.baseline || compareVersions(from, result.baseline) > 0)) result.baseline = from;
    if (wanted && !wanted.has(skill.id)) continue;

    const next = await readTree(bundled.dir);
    if (hashFiles(next) === localHash) {
      result.upToDate.push(skill.id);
      continue;
    }
    showDiff(skill.id, local, next, from ? `update from ${from} to ${VERSION}` : `differs from the ${VERSION} starter skill`);
    if (await decide(ctx, skill.id, !from)) result.payloads.push({ name: skill.id, files: next, origin: 'bundled', overwrite: true });
  }
  return result;
}

interface ImportedResult {
  payloads: SkillPayload[];
  upToDate: string[];
  hashes: Map<string, { hash: string; sha?: string }>;
}

async function checkImported(ctx: Ctx, lock: LockFile, wanted: Set<string> | null): Promise<ImportedResult> {
  const result: ImportedResult = { payloads: [], upToDate: [], hashes: new Map() };
  const groups = new Map<string, string[]>();
  for (const name of Object.keys(lock.skills)) {
    if (wanted && !wanted.has(name)) continue;
    const key = groupKey(lock.skills[name]!);
    groups.set(key, [...(groups.get(key) ?? []), name]);
  }

  const s = spinner();
  for (const group of groups.values()) {
    const first = lock.skills[group[0]!]!;
    const src = first.type === 'local' ? parseSource(first.localPath!, ctx.root) : parseSource(`${first.owner}/${first.repo}${first.ref ? `@${first.ref}` : ''}`);
    s.start(`Checking ${first.source}`);
    let opened: OpenedSource;
    try {
      opened = await openSource(src);
    } catch (err) {
      s.error(`Could not fetch ${first.source}: ${(err as Error).message}`);
      continue;
    }
    s.stop(`Fetched ${first.source}${opened.sha ? theme.dim(` @ ${opened.sha.slice(0, 7)}`) : ''}`);
    try {
      for (const name of group) {
        const entry = lock.skills[name]!;
        const upstream = await upstreamFiles(opened, entry, name);
        if (!upstream) {
          out.warn(`${name}: no longer found at ${entry.path || 'the repo root'} in ${entry.source}.`);
          continue;
        }
        const upstreamHash = hashFiles(upstream);
        if (upstreamHash === entry.hash) {
          result.upToDate.push(name);
          continue;
        }
        const dir = path.join(ctx.root, SKILLS_DIR, name);
        const local = (await pathKind(dir)) === 'dir' ? await readTree(dir) : {};
        showDiff(name, local, upstream, `update available from ${entry.source}`);
        if (!(await decide(ctx, name, hashFiles(local) !== entry.hash))) continue;
        result.payloads.push({ name, files: upstream, origin: entry.source, overwrite: true });
        result.hashes.set(name, { hash: upstreamHash, sha: opened.sha });
      }
    } finally {
      await opened.cleanup();
    }
  }
  return result;
}

/** Returns the skills to install, or 'listed' when new skills were only reported. */
async function pickNewSkills(ctx: Ctx, opt: UpdateOptions['new'], catalog: SkillInfo[], installedIds: Set<string>, history: SkillHistory, baseline?: string): Promise<SkillPayload[] | 'listed'> {
  const missing = catalog.filter((s) => !installedIds.has(s.id));
  if (typeof opt === 'string') {
    const names = parseList(opt) ?? [];
    const invalid = names.filter((n) => !missing.some((s) => s.id === n));
    if (invalid.length) throw new Error(`Not a starter skill you're missing: ${invalid.join(', ')}. Run \`asm list\` to see the catalog.`);
    return catalogPayloads(names);
  }

  const fresh = baseline
    ? missing.filter((s) => {
        const since = introducedIn(history, s.id);
        return since !== undefined && compareVersions(since, baseline) > 0;
      })
    : [];
  if (!fresh.length) return [];

  const label = `New since ${baseline}`;
  if (opt === true) return catalogPayloads(fresh.map((s) => s.id));
  if (!ctx.interactive) {
    out.info(`${label}: ${fresh.map((s) => s.id).join(', ')}. Install them with ${theme.code('asm update --new')}, or pick some with ${theme.code('asm add <name>')}.`);
    return 'listed';
  }
  const chosen = await multiselect<string>({
    message: `${label}. Which do you want to install? (space to toggle, enter to confirm)`,
    options: fresh.map((s) => ({
      value: s.id,
      label: s.alwaysOn ? `${s.id} ${theme.dim('[always-on]')}` : s.id,
      hint: truncate(s.description, 70),
    })),
    initialValues: fresh.filter((s) => s.isDefault).map((s) => s.id),
    required: false,
  });
  return catalogPayloads(chosen);
}

export async function updateCommand(names: string[], opts: UpdateOptions, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Update');
  await checkCliVersion();

  const [lock, catalog, installed, history] = await Promise.all([readLock(ctx.root), loadCatalog(), loadInstalled(ctx.root), loadHistory()]);
  const installedIds = new Set(installed.map((s) => s.id));
  const wanted = names.length ? new Set(names) : null;
  for (const name of names) {
    if (lock.skills[name] || (installedIds.has(name) && catalog.some((c) => c.id === name))) continue;
    if (catalog.some((c) => c.id === name)) out.warn(`${name} isn't installed. Add it with ${theme.code(`asm add ${name}`)}.`);
    else out.warn(`${name} isn't a starter skill and wasn't imported with \`asm import\`, so there's nothing to update it from.`);
  }

  const bundled = await checkBundled(ctx, catalog, installed, history, lock, wanted);
  const imported = await checkImported(ctx, lock, wanted);
  const upToDate = [...bundled.upToDate, ...imported.upToDate].sort();
  if (upToDate.length) out.success(`Up to date: ${upToDate.join(', ')}.`);
  const picked = wanted && !opts.new ? [] : await pickNewSkills(ctx, opts.new, catalog, installedIds, history, bundled.baseline);
  const added = picked === 'listed' ? [] : picked;

  const payloads = [...bundled.payloads, ...imported.payloads, ...added];
  const plan = await planWithPrompts(ctx, { payloads });
  if (plan.cs.isEmpty && !plan.cs.warnings.length && picked === 'listed') {
    out.info('Nothing else to change.');
    if (!nested) out.outro('Done.');
    return;
  }
  if (imported.hashes.size) {
    const now = new Date().toISOString();
    for (const [name, { hash, sha }] of imported.hashes) {
      lock.skills[name] = { ...lock.skills[name]!, hash, sha: sha ?? lock.skills[name]!.sha, updatedAt: now };
    }
    await queueLockWrite(plan.cs, lock);
  }
  const result = await reviewAndApply(ctx, plan, 'Updates');
  if (result) {
    const updated = plan.written.filter((n) => !added.some((a) => a.name === n));
    const installedNew = plan.written.filter((n) => added.some((a) => a.name === n));
    if (updated.length) out.success(`Updated ${updated.map((n) => theme.code(n)).join(', ')}.`);
    if (installedNew.length) out.success(`Installed ${installedNew.map((n) => theme.code(n)).join(', ')}.`);
  }
  if (!nested) out.outro('Done.');
}
