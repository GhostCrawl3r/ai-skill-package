#!/usr/bin/env node
// Writes templates/skills-history.json: for every bundled skill, the hash of each released
// version of its files and the first version that shipped it. `asm update` uses it to tell an
// unedited copy from an older release (safe to update) apart from a copy the user changed.
// Reads every v* git tag plus the working tree (labelled with package.json's version).
// Runs in the `version` lifecycle; pass --stage to `git add` the result.
// The hash must match hashFiles() in src/fs-safe.ts; test/update.test.ts checks this.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = new URL('..', import.meta.url);
const SKILLS = 'templates/skills';
const OUT = 'templates/skills-history.json';
const SKIP_DIRS = new Set(['.git', 'node_modules']);

const git = (...args) => execFileSync('git', args, { cwd: ROOT, maxBuffer: 64 * 1024 * 1024 });

function hashFiles(files) {
  const hash = createHash('sha256');
  for (const key of Object.keys(files).sort()) {
    const buf = files[key];
    hash.update(key);
    hash.update('\0');
    hash.update(buf.includes(13) ? Buffer.from(buf.toString('utf8').replace(/\r\n/g, '\n')) : buf);
    hash.update('\0');
  }
  return `sha256-${hash.digest('hex')}`;
}

/** { skill: { relPath: Buffer } } for a git tag. */
function skillsAtTag(tag) {
  const out = {};
  const listing = git('ls-tree', '-r', '--full-tree', tag, '--', `${SKILLS}/`).toString('utf8');
  for (const line of listing.split('\n').filter(Boolean)) {
    const [meta, file] = line.split('\t');
    const [mode, type, blob] = meta.split(' ');
    if (type !== 'blob' || mode === '120000') continue;
    const parts = file.slice(SKILLS.length + 1).split('/');
    if (parts.length < 2 || parts.slice(1, -1).some((p) => SKIP_DIRS.has(p))) continue;
    (out[parts[0]] ??= {})[parts.slice(1).join('/')] = git('cat-file', 'blob', blob);
  }
  return out;
}

function skillsInWorkingTree() {
  const out = {};
  const base = new URL(`${SKILLS}/`, ROOT);
  for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const files = {};
    const walk = (dir, prefix) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        if (e.isSymbolicLink()) continue;
        const rel = prefix ? `${prefix}/${e.name}` : e.name;
        if (e.isDirectory()) {
          if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), rel);
        } else if (e.isFile()) files[rel] = fs.readFileSync(path.join(dir, e.name));
      }
    };
    walk(path.join(base.pathname.replace(/^\/([A-Za-z]:)/, '$1'), entry.name), '');
    if (files['SKILL.md']) out[entry.name] = files;
  }
  return out;
}

const compare = (a, b) => {
  const pa = a.split(/[.-]/).map((x) => (Number.isNaN(Number(x)) ? x : Number(x)));
  const pb = b.split(/[.-]/).map((x) => (Number.isNaN(Number(x)) ? x : Number(x)));
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    if (pa[i] === pb[i]) continue;
    if (pa[i] === undefined) return -1;
    if (pb[i] === undefined) return 1;
    return pa[i] < pb[i] ? -1 : 1;
  }
  return 0;
};

const version = JSON.parse(fs.readFileSync(new URL('package.json', ROOT), 'utf8')).version;
const tags = git('tag', '--list', 'v*').toString('utf8').split('\n').filter(Boolean);
const snapshots = [
  ...tags.map((tag) => ({ version: tag.slice(1), skills: skillsAtTag(tag) })),
  { version, skills: skillsInWorkingTree() },
].sort((a, b) => compare(a.version, b.version));

const skills = {};
for (const snap of snapshots) {
  for (const [name, files] of Object.entries(snap.skills)) {
    if (!files['SKILL.md']) continue;
    const hash = hashFiles(files);
    (skills[name] ??= {})[hash] ??= snap.version;
  }
}
const sorted = Object.fromEntries(Object.keys(skills).sort().map((k) => [k, skills[k]]));
fs.writeFileSync(new URL(OUT, ROOT), `${JSON.stringify({ version: 1, skills: sorted }, null, 2)}\n`);
if (process.argv.includes('--stage')) git('add', OUT);
console.log(`${OUT}: ${Object.keys(sorted).length} skills across ${snapshots.length} versions.`);
