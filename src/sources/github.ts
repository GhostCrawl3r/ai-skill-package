import { MAX_ARCHIVE_BYTES, PKG_NAME, VERSION } from '../constants.js';
import { extractTarball, UnsafeArchiveError } from './archive.js';
import type { GitHubSource } from './parse.js';

export type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

/** Indirection so tests can serve a fixture tarball instead of hitting the network. */
export const netDeps: { fetch: Fetcher } = { fetch: (url, init) => fetch(url, init) };

export interface Fetched {
  dir: string;
  sha?: string;
  skipped: string[];
  cleanup: () => Promise<void>;
}

function headers(accept: string): Record<string, string> {
  const h: Record<string, string> = { 'User-Agent': `${PKG_NAME}/${VERSION}`, Accept: accept };
  const token = process.env.GITHUB_TOKEN ?? process.env.GH_TOKEN;
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

async function resolveSha(src: GitHubSource): Promise<string | undefined> {
  const ref = encodeURIComponent(src.ref ?? 'HEAD');
  try {
    const res = await netDeps.fetch(`https://api.github.com/repos/${src.owner}/${src.repo}/commits/${ref}`, {
      headers: headers('application/vnd.github.sha'),
    });
    if (!res.ok) return undefined;
    const sha = (await res.text()).trim();
    return /^[0-9a-f]{40}$/.test(sha) ? sha : undefined;
  } catch {
    return undefined;
  }
}

async function readLimited(res: Response): Promise<Buffer> {
  const declared = Number(res.headers.get('content-length') ?? 0);
  if (declared > MAX_ARCHIVE_BYTES) throw new UnsafeArchiveError('Repository archive is larger than 10 MB.');
  if (!res.body) return Buffer.from(await res.arrayBuffer());
  const chunks: Buffer[] = [];
  let total = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > MAX_ARCHIVE_BYTES) {
      await reader.cancel();
      throw new UnsafeArchiveError('Repository archive is larger than 10 MB.');
    }
    chunks.push(Buffer.from(value));
  }
  return Buffer.concat(chunks);
}

/** Downloads a repository tarball (no git needed) and extracts it with archive guards. */
export async function fetchGitHub(src: GitHubSource): Promise<Fetched> {
  const sha = await resolveSha(src);
  const urls = sha
    ? [`https://codeload.github.com/${src.owner}/${src.repo}/tar.gz/${sha}`]
    : [
        `https://codeload.github.com/${src.owner}/${src.repo}/tar.gz/${encodeURIComponent(src.ref ?? 'HEAD')}`,
        `https://api.github.com/repos/${src.owner}/${src.repo}/tarball/${src.ref ? encodeURIComponent(src.ref) : ''}`,
      ];

  let lastStatus = 0;
  for (const url of urls) {
    const res = await netDeps.fetch(url, { headers: headers('application/octet-stream'), redirect: 'follow' });
    if (!res.ok) {
      lastStatus = res.status;
      continue;
    }
    const data = await readLimited(res);
    const extracted = await extractTarball(data);
    return { ...extracted, sha };
  }
  const hint =
    lastStatus === 404
      ? ' Check the owner/repo and ref. For private repos, set GITHUB_TOKEN.'
      : lastStatus === 403
        ? ' GitHub rate-limited the request; set GITHUB_TOKEN and try again.'
        : '';
  throw new Error(`Could not download github.com/${src.owner}/${src.repo}${src.ref ? `@${src.ref}` : ''} (HTTP ${lastStatus}).${hint}`);
}
