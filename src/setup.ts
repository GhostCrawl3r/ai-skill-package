import { existsSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  appendImportedSection,
  readAgentsTemplate,
  renderAgentsFromTemplate,
  renderManagedBlock,
  upsertManagedBlock,
  type BlockSkill,
} from './agents-md.js';
import { loadInstalled, type SkillPayload } from './catalog.js';
import { ChangeSet, queueGitignoreEntry } from './changes.js';
import { AGENTS_MD, SKILLS_DIR } from './constants.js';
import type { DetectedItem } from './detect/index.js';
import { hashFiles, readText, readTree } from './fs-safe.js';
import { detectLinkedTools, inspectLink } from './links.js';
import { readSkillMeta, splitFrontmatter, stringifyFrontmatter } from './skill-format.js';
import { allLinkSpecs, TOOL_IDS, type LinkSpec, type ToolId } from './tools.js';

export interface SetupInput {
  payloads?: SkillPayload[];
  migrate?: DetectedItem[];
  /** Tools whose links should be created or repaired. */
  linkTools?: ToolId[];
  /** What to do when a skill with the same name but different content is already installed. */
  onSkillConflict?: 'skip' | 'overwrite';
  /** What to do when a real file or folder sits where a link should go. */
  onLinkConflict?: 'skip' | 'backup';
}

export interface SetupPlan {
  cs: ChangeSet;
  written: string[];
  unchanged: string[];
  skipped: string[];
  linkConflicts: LinkSpec[];
}

export function renamePayload(payload: SkillPayload, name: string): SkillPayload {
  const md = payload.files['SKILL.md']?.toString('utf8');
  const files = { ...payload.files };
  if (md !== undefined) {
    const { data, body, hasFrontmatter } = splitFrontmatter(md);
    if (hasFrontmatter && data.name !== name) files['SKILL.md'] = Buffer.from(stringifyFrontmatter({ ...data, name }, body));
  }
  return { ...payload, name, files };
}

/** Skill names that would collide with an installed skill (with different content) or with each other. */
export async function findSkillConflicts(root: string, payloads: SkillPayload[]): Promise<SkillPayload[]> {
  const seen = new Set<string>();
  const conflicts: SkillPayload[] = [];
  for (const p of payloads) {
    const dir = path.join(root, SKILLS_DIR, p.name);
    if (seen.has(p.name)) conflicts.push(p);
    else if (existsSync(dir) && hashFiles(await readTree(dir)) !== hashFiles(p.files)) conflicts.push(p);
    seen.add(p.name);
  }
  return conflicts;
}

export async function planSetup(root: string, input: SetupInput): Promise<SetupPlan> {
  const cs = new ChangeSet(root);
  const plan: SetupPlan = { cs, written: [], unchanged: [], skipped: [], linkConflicts: [] };
  const migrate = input.migrate ?? [];
  const payloads = [...(input.payloads ?? []), ...migrate.flatMap((m) => (m.skill ? [m.skill] : []))];
  const linkTools = input.linkTools ?? [];

  const installed = new Map((await loadInstalled(root)).map((s) => [s.id, s as BlockSkill]));
  const blockSkills = new Map<string, BlockSkill>(installed);
  const claimed = new Set<string>();

  for (const payload of payloads) {
    const rel = `${SKILLS_DIR}/${payload.name}`;
    if (claimed.has(payload.name)) {
      plan.skipped.push(payload.name);
      cs.warnings.push(`Skipped a second skill named "${payload.name}" from ${payload.origin}.`);
      continue;
    }
    claimed.add(payload.name);
    const dir = path.join(root, rel);
    if (existsSync(dir)) {
      const same = hashFiles(await readTree(dir)) === hashFiles(payload.files);
      if (same) {
        plan.unchanged.push(payload.name);
        continue;
      }
      if (input.onSkillConflict !== 'overwrite' && !payload.overwrite) {
        plan.skipped.push(payload.name);
        cs.warnings.push(`Kept your existing "${payload.name}" skill; it differs from ${payload.origin} (use --force to replace it).`);
        continue;
      }
      cs.backup(rel);
    }
    for (const [file, content] of Object.entries(payload.files)) await cs.write(`${rel}/${file}`, content);
    const md = payload.files['SKILL.md']?.toString('utf8') ?? '';
    blockSkills.set(payload.name, { ...readSkillMeta(md, payload.name), id: payload.name });
    plan.written.push(payload.name);
  }

  // AGENTS.md: keep user content, merge other tools' instructions, refresh the managed block.
  let agents = (await readText(path.join(root, AGENTS_MD))) ?? renderAgentsFromTemplate(await readAgentsTemplate(), '');
  for (const item of migrate) if (item.merge) agents = appendImportedSection(agents, item.merge.title, item.merge.body);
  const blockTools = [...new Set([...linkTools, ...(await detectLinkedTools(root))])].sort(
    (a, b) => TOOL_IDS.indexOf(a) - TOOL_IDS.indexOf(b),
  );
  agents = upsertManagedBlock(agents, renderManagedBlock([...blockSkills.values()], blockTools));
  await cs.write(AGENTS_MD, agents);

  for (const item of migrate) for (const rel of item.backup) cs.backup(rel);
  const linkPaths = new Set(allLinkSpecs(linkTools).map((s) => s.path));
  const emptied = new Set<string>();
  for (const item of migrate) {
    for (const rel of item.backup) {
      // Top-level tool folders (.claude, .cursor, .github) are kept; they often hold other settings.
      for (let dir = path.posix.dirname(rel); dir.includes('/') && !dir.startsWith('.agents'); dir = path.posix.dirname(dir)) {
        if (!linkPaths.has(dir)) emptied.add(dir);
      }
    }
  }
  // Deepest first, so `.claude/commands/git` goes before `.claude/commands`. Only removed if empty.
  for (const dir of [...emptied].sort((a, b) => b.split('/').length - a.split('/').length)) cs.rmdirEmpty(dir);

  const specs = allLinkSpecs(linkTools);
  const needsSkillsDir = specs.some((s) => s.target === SKILLS_DIR);
  if (needsSkillsDir && !existsSync(path.join(root, SKILLS_DIR)) && plan.written.length === 0) {
    await cs.write(`${SKILLS_DIR}/.gitkeep`, '');
  }

  for (const spec of specs) {
    const state = await inspectLink(root, spec);
    if (state === 'ok' || state === 'stub') continue;
    if (state === 'missing') {
      cs.link(spec);
    } else if (state === 'wrong-link' || state === 'broken-link') {
      cs.link(spec, true);
    } else if (cs.backedUp(spec.path)) {
      cs.link(spec, true);
    } else if (state === 'conflict-dir' && (await allChildrenBackedUp(root, spec.path, cs))) {
      cs.rmdirEmpty(spec.path);
      cs.link(spec, true);
    } else if (input.onLinkConflict === 'backup') {
      cs.backup(spec.path);
      cs.link(spec, true);
    } else {
      plan.linkConflicts.push(spec);
      cs.warnings.push(`Skipped linking ${spec.path}: a real ${state === 'conflict-dir' ? 'folder' : 'file'} is there.`);
    }
  }

  if (cs.ops.some((op) => op.kind === 'backup')) await queueGitignoreEntry(cs);
  return plan;
}

async function allChildrenBackedUp(root: string, rel: string, cs: ChangeSet): Promise<boolean> {
  try {
    const entries = await fs.readdir(path.join(root, rel));
    return entries.length > 0 && entries.every((e) => cs.backedUp(`${rel}/${e}`));
  } catch {
    return false;
  }
}
