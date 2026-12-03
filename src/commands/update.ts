import path from 'node:path';
import type { SkillPayload } from '../catalog.js';
import { SKILLS_DIR } from '../constants.js';
import { makeCtx, type GlobalOptions } from '../context.js';
import { fileChanges, renderDiff } from '../diff.js';
import { planWithPrompts, reviewAndApply } from '../flow.js';
import { hashFiles, pathKind, readTree, type FileMap } from '../fs-safe.js';
import { renamePayload } from '../setup.js';
import { openSource, type OpenedSource } from '../sources/index.js';
import { discoverSkills } from '../sources/discover.js';
import { queueLockWrite, readLock, type LockEntry } from '../sources/lock.js';
import { parseSource } from '../sources/parse.js';
import { out, spinner } from '../ui/output.js';
import { confirm } from '../ui/prompts.js';
import { theme } from '../ui/theme.js';

function groupKey(e: LockEntry): string {
  return e.type === 'local' ? `local:${e.localPath}` : `github:${e.owner}/${e.repo}@${e.ref ?? ''}`;
}

async function upstreamFiles(opened: OpenedSource, entry: LockEntry, name: string): Promise<FileMap | null> {
  const found = await discoverSkills(opened.dir, entry.path || undefined, name).catch(() => []);
  const match = found.find((f) => f.relDir === entry.path) ?? (found.length === 1 ? found[0] : undefined);
  if (!match) return null;
  return renamePayload({ name, files: match.files, origin: entry.source }, name).files;
}

export async function updateCommand(names: string[], opts: GlobalOptions, nested = false): Promise<void> {
  const ctx = makeCtx(opts, nested);
  if (!nested) out.intro('Update imported skills');
  const lock = await readLock(ctx.root);
  const targets = (names.length ? names : Object.keys(lock.skills)).filter((n) => {
    if (lock.skills[n]) return true;
    out.warn(`${n} was not imported with asm import, so there is nothing to update it from.`);
    return false;
  });
  if (!targets.length) {
    out.info('No imported skills to update. Import some with `asm import owner/repo`.');
    if (!nested) out.outro('Done.');
    return;
  }

  const groups = new Map<string, string[]>();
  for (const name of targets) {
    const key = groupKey(lock.skills[name]!);
    groups.set(key, [...(groups.get(key) ?? []), name]);
  }

  const payloads: SkillPayload[] = [];
  const newHashes = new Map<string, { hash: string; sha?: string }>();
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
          out.success(`${name} is up to date.`);
          continue;
        }
        const dir = path.join(ctx.root, SKILLS_DIR, name);
        const local = (await pathKind(dir)) === 'dir' ? await readTree(dir) : {};
        const modified = hashFiles(local) !== entry.hash;
        const changes = fileChanges(local, upstream);
        const summary = [
          changes.changed.length ? `changed: ${changes.changed.join(', ')}` : '',
          changes.added.length ? `added: ${changes.added.join(', ')}` : '',
          changes.removed.length ? `removed: ${changes.removed.join(', ')}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        out.note(
          `${renderDiff(local['SKILL.md']?.toString('utf8') ?? '', upstream['SKILL.md']?.toString('utf8') ?? '')}\n\n${theme.dim(summary)}`,
          `${name}: update available`,
        );
        if (modified) out.warn(`${name} has local edits. Updating replaces them (the old copy goes to backup).`);

        let apply: boolean;
        if (ctx.interactive) apply = await confirm({ message: `Update ${name}?`, initialValue: !modified });
        else apply = !modified || ctx.force;
        if (!apply) {
          if (modified && !ctx.interactive) out.warn(`Skipped ${name}; rerun with --force to overwrite your local edits.`);
          continue;
        }
        payloads.push({ name, files: upstream, origin: entry.source, overwrite: true });
        newHashes.set(name, { hash: upstreamHash, sha: opened.sha });
      }
    } finally {
      await opened.cleanup();
    }
  }

  if (!payloads.length) {
    if (!nested) out.outro('Nothing to update.');
    return;
  }

  const plan = await planWithPrompts(ctx, { payloads });
  const now = new Date().toISOString();
  for (const [name, { hash, sha }] of newHashes) {
    lock.skills[name] = { ...lock.skills[name]!, hash, sha: sha ?? lock.skills[name]!.sha, updatedAt: now };
  }
  await queueLockWrite(plan.cs, lock);
  const result = await reviewAndApply(ctx, plan, 'Updates');
  if (result) out.success(`Updated ${[...newHashes.keys()].map((n) => theme.code(n)).join(', ')}.`);
  if (!nested) out.outro('Done.');
}
