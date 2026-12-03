---
name: security-review
description: Check code or a diff for exploitable issues (injection, broken auth, exposed secrets, unsafe dependencies, data leaks), with severity and fixes. Use for "/security-review" or before a release.
metadata:
  category: engineering
---

# Security review

Look for problems an attacker could actually use. Trace untrusted input from where it enters to where it's used.

## Scope

Start with what changed (`git diff`, the PR) and the code it touches. For a full review, start at entry points: HTTP handlers, CLI arguments, webhooks, file uploads, message consumers, scheduled jobs.

## Check

- **Injection:** user input reaching SQL, shell commands, `eval`, templates, HTML (XSS), file paths (`../`), URLs fetched by the server (SSRF), regexes (ReDoS), or deserializers. Look for string concatenation where parameters or escaping belong.
- **Authentication and authorization:** endpoints without auth; checks that trust client-supplied IDs or roles; one user able to read or change another's data (IDOR); missing checks on admin paths; weak session or token handling.
- **Secrets:** keys, tokens or passwords in code, config, tests, logs or error messages; secrets sent to the client.
- **Data exposure:** responses returning more fields than needed; personal data in logs or analytics; verbose errors and stack traces in production.
- **Web specifics:** CSRF on state-changing requests, open redirects, permissive CORS, missing security headers, cookies without `HttpOnly`, `Secure` and `SameSite`.
- **Dependencies:** run the ecosystem's audit (`npm audit`, `pip-audit`, `cargo audit`, `bundle audit`); flag unmaintained or typo-squatted packages and install scripts.
- **Crypto and randomness:** home-made crypto, MD5 or SHA-1 for passwords, non-cryptographic random values for tokens.
- **Resource limits:** missing rate limits, unbounded uploads, queries or loops a user can trigger.

## Report

```text
[High] <title>: path/file.ts:42
Attack: <how someone would exploit it, in one or two sentences>
Fix: <specific change>
```

Order by severity (Critical, High, Medium, Low). Report only issues with a plausible attack path, and say what you didn't check. Never test against production systems or real user data, and don't include working exploit payloads beyond what's needed to explain the issue.
