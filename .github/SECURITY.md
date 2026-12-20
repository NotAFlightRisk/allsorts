# Security policy

Thanks for helping keep this project and the people using it safe 💛

---

## Supported versions

Our version history is linear, and we use semantic versioning. Only the latest release gets patched, so check you're on it before reporting anything.

---

## What's in scope

Allsorts has no accounts or logins on purpose, so anyone who can reach it can read every site's stats. It listens on `127.0.0.1` by default, and the README asks you to keep it on localhost or behind a VPN or a proxy that does auth. Somebody seeing the dashboard because it was put on the open internet isn't a vulnerability.

What is, is anything that gets Allsorts to write to or change ClickHouse, run a query it didn't mean to, or show something that isn't Plausible's aggregate stats. It only ever needs read access, so [give it a read-only login](./README.md#a-read-only-login).

---

## Reporting a vulnerability

> [!IMPORTANT]
> Please don't report anything publicly (issues, PRs, discussions) without giving us at least 30 days to respond and handle it.

Acceptable channels:

1. **GitHub** (preferred) - open an [advisory](https://github.com/NotAFlightRisk/allsorts/security/advisories/new) from the Security tab
2. **Email** - [security@peng.ly](mailto:security@peng.ly) (PGP: [`A8431F9F332FB0CD`](https://github.com/NotAFlightRisk.gpg))

Include the type of issue, the affected version and file paths, steps to reproduce, a PoC if you've got one, and what an attacker could actually achieve with it.

Keep it short, and don't over-state the impact - it's not helpful. Using AI is fine, just say that you have.

### What happens next

I'll try to acknowledge and triage within 48 hours. If it's valid, I'll get a fix out within 2 weeks and publish the advisory, and I'll keep you updated throughout.

---

## Disclosure

Coordinated, so give us a fair chance to ship a fix before going public. Happy to credit you in the advisory and release notes, or leave you out of it - your call.

---

## Safe harbour

Report in good faith, stick to this policy, and steer clear of privacy violations, data destruction and service disruption, and I won't pursue or support legal action against you.
