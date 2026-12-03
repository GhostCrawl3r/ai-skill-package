#!/usr/bin/env node
// Keeps CHANGELOG.md in step with releases. Wired into `npm version` via package.json:
//   preversion: node scripts/changelog.mjs check    -> fails if [Unreleased] is empty
//   version:    node scripts/changelog.mjs release  -> moves [Unreleased] under the new version
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const FILE = new URL('../CHANGELOG.md', import.meta.url);
const REPO = 'https://github.com/GhostCrawl3r/ai-skill-package';
const UNRELEASED = /^## \[Unreleased\][^\n]*\n([\s\S]*?)(?=^## \[)/m;

const text = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
const match = UNRELEASED.exec(text);
if (!match) fail('CHANGELOG.md needs a "## [Unreleased]" section followed by at least one released version.');
const entries = match[1].trim();

const command = process.argv[2];
if (command === 'check') {
  if (!entries) fail('CHANGELOG.md has nothing under [Unreleased]. Describe the changes in this release there first (see .agents/skills/changelog/SKILL.md).');
  console.log('CHANGELOG.md: [Unreleased] has entries.');
} else if (command === 'release') {
  const version = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;
  if (new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\]`, 'm').test(text)) fail(`CHANGELOG.md already has a ${version} section.`);
  if (!entries) fail('CHANGELOG.md has nothing under [Unreleased].');
  const previous = /^## \[(\d+\.\d+\.\d+[^\]]*)\]/m.exec(text.slice(match.index + match[0].length))?.[1];
  const date = new Date().toISOString().slice(0, 10);

  let next = text.replace(UNRELEASED, `## [Unreleased]\n\n## [${version}] - ${date}\n\n${entries}\n\n`);
  next = next.replace(/^\[Unreleased\]: .*$/m, `[Unreleased]: ${REPO}/compare/v${version}...HEAD\n[${version}]: ${REPO}/compare/v${previous}...v${version}`);
  fs.writeFileSync(FILE, next);
  execFileSync('git', ['add', 'CHANGELOG.md']);
  console.log(`CHANGELOG.md: moved [Unreleased] to [${version}] - ${date}.`);
} else if (command === 'has') {
  const version = process.argv[3];
  if (!version || !new RegExp(`^## \\[${version.replace(/\./g, '\\.')}\\]`, 'm').test(text)) fail(`CHANGELOG.md has no section for ${version}.`);
  console.log(`CHANGELOG.md has a ${version} section.`);
} else {
  fail('Usage: node scripts/changelog.mjs check | release | has <version>');
}

function fail(message) {
  console.error(`✖ ${message}`);
  process.exit(1);
}
