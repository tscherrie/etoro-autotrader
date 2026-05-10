# Contributing

This repository contains a Codex plugin plus a public strategy lab.

## Plugin Changes

Use pull requests against `main` for code, docs, schemas, and shared prompt
changes. Keep live trading credentials and runtime state out of commits.

Run before opening a PR:

```bash
npm test
```

## Strategy Lab Contributions

Each participant should publish sanitized files under:

```text
lab/participants/<participant-id>/
```

Use:

```bash
scripts/etoro-autotrader export-public-report --participant <participant-id>
```

The export command intentionally excludes API keys, account IDs, raw ledgers,
exact private balances, exact open positions, and manual portfolio positions.

## Collaboration Model

- `main` is the shared stable plugin and public strategy-lab data.
- Feature branches are for code changes or strategy-lab improvements.
- Participant reports may be committed directly or via PRs, depending on repo
  permissions.
- Friends who should push directly can be GitHub collaborators with write access.

## Safety

Never commit:

- eToro `x-user-key`;
- `.env` files;
- copied `config.json` with credentials;
- raw `ledger.json`;
- raw `journal.jsonl`;
- private account screenshots or exports.
