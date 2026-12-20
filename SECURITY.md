# Security Policy

e-Munshi Desktop handles access to school records and therefore treats security and
privacy as release-blocking concerns.

## Supported versions

| Version | Security support |
| --- | --- |
| 1.0.x | Supported for security fixes |
| Earlier than 1.0 | Not released |

## Report a vulnerability privately

Email **admin.smkmil@gmail.com** with the subject `e-Munshi Desktop Security`.
Alternatively use GitHub's private vulnerability reporting link on the repository
Security tab if it is enabled for the repository.

Do **not** open a public issue, pull request, discussion or social-media post for a
vulnerability. Do not include real passwords, session cookies, API keys, private
keys, IC numbers or student records. Use synthetic data or the minimum screenshot
needed to explain the problem.

Please include:

- affected desktop version and Windows version;
- the security boundary you believe is crossed and the affected user or data;
- concise reproduction steps or a source reference;
- whether the issue affects the desktop client, packaging, update pipeline or the
  existing e-Munshi web service;
- a safe way to contact you.

## Scope

In scope for this repository:

- Tauri capabilities, IPC commands, CSP and local asset handling;
- the fixed-origin and external-link allowlists;
- workspace WebView isolation and navigation controls;
- download handling and local session-data clearing;
- updater signature trust, Microsoft Store MSIX packaging/submission security,
  release packaging and GitHub Actions;
- accidental credential, session or student-data disclosure caused by this client.

The production PHP/MySQL e-Munshi application is **not** in this repository and was
not modified by this project. Report defects in that service through the same
support address; they are not automatically fixed by updating the desktop client.

Out of scope: missing hardening with no demonstrated boundary violation, social
engineering, physical access to an unlocked device, and vulnerabilities in
unmodified third-party software without a desktop-specific impact. Third-party
issues that do affect the desktop client are still welcome.

## Safe harbour

Good-faith research that respects privacy, avoids service disruption, does not
access other users' data, and gives the maintainers a reasonable opportunity to
respond before disclosure is welcome. Do not test against the live production
service in ways that could affect other users or school operations.

We will acknowledge a report when practical and explain whether it is reproducible
and in scope. This is a school project: no bug bounty or payment is offered, and
response times are best effort. Please allow time for a fix before public
disclosure.

## Security design and release process

Read [docs/SECURITY.md](docs/SECURITY.md) for the implemented controls and
[docs/SECURITY_ASSESSMENT.md](docs/SECURITY_ASSESSMENT.md) for the desktop-specific
assessment. The GitHub Release workflow requires updater signing secrets and
CA-issued Authenticode credentials and refuses to publish if quality checks or
signing fail. The Microsoft Store channel uses a separate unsigned MSIX built with
the GitHub updater disabled; Microsoft Store re-signs after certification, and
Store submission is manual, protected and never triggered by a tag.

Never post production secrets in any repository channel. If a secret is exposed,
revoke or rotate it first, then report the exposure privately.
