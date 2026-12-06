# Security Policy

## Supported versions

Only the latest major version receives security fixes.

| Version | Supported          |
| ------- | ------------------ |
| 3.x     | :white_check_mark: |
| < 3.0   | :x:                |

## Reporting a vulnerability

Please do **not** open a public issue for security problems.

Report it privately through [GitHub's private vulnerability reporting](https://github.com/manishekhawat/device-type-capture/security/advisories/new) (Security tab → "Report a vulnerability"), or email techbana@gmail.com with "SECURITY" in the subject.

Please include the affected version, a description of the issue, and steps or code to reproduce it. You can expect an acknowledgement within 5 working days and an update on next steps within 10 working days. Once a fix is released we will credit you in the advisory unless you ask us not to.

## Supply chain

Releases are published from GitHub Actions by semantic-release with [npm provenance](https://docs.npmjs.com/generating-provenance-statements), so you can check that a published version was built from this repository with `npm audit signatures`.
