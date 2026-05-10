# Security Policy

This repository is intended to be shareable, but live trading state is private.

## Never Commit

- eToro `x-user-key`
- `.env` files
- copied `config.json` containing credentials
- raw `ledger.json`
- raw `journal.jsonl`
- exact private balances
- exact open positions
- account IDs
- manual portfolio positions

## Public Strategy Lab

Only sanitized strategy cards and weekly reports belong in `lab/`. They should
contain percentages, counts, source tags, and high-level risk posture.

## Reporting Issues

If you find a leak or safety issue, rotate affected credentials immediately and
remove the exposed data from Git history before sharing the repository further.
