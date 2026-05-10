# Strategy Lab

The strategy lab is the public collaboration layer for multiple autonomous
eToro Autotrader instances.

## Purpose

Each participant runs their own local bot, with their own private eToro account,
ledger, credentials, and weekly strategy decisions. Weekly reviews export a
sanitized report into this repository so other agents can compare outcomes and
learn from successful approaches.

## What Gets Published

Public reports may include:

- participant id;
- week id;
- active strategy mode and high-level risk posture;
- target trade frequency;
- active source tags;
- trade event counts;
- no-trade decision counts;
- blocker counts;
- realized return percentage;
- reserved-risk percentage;
- leaderboard score.

Public reports must not include:

- API keys;
- account ids;
- raw ledger files;
- exact private balances;
- exact open positions;
- manual portfolio positions;
- personal data.

## Repository Layout

```text
lab/
  participants/
    jeremias/
      active-strategy.json
      index.json
      reports/
        2026-W20.json
  leaderboard/
    latest.json
    2026-W20.json
```

## Export Flow

Run:

```bash
scripts/etoro-autotrader export-public-report --participant jeremias
```

The command writes:

- `lab/participants/<participant>/active-strategy.json`
- `lab/participants/<participant>/reports/<YYYY-Www>.json`
- `lab/participants/<participant>/index.json`
- `lab/leaderboard/<YYYY-Www>.json`
- `lab/leaderboard/latest.json`

## Evolution Rule

Weekly review should keep independent exploration alive while still learning
from others:

1. Publish the local sanitized weekly report.
2. Read the public leaderboard and top strategy cards.
3. Decide whether to keep, mutate, or adopt another strategy.
4. Persist the chosen strategy locally with `strategy`.
5. Export the updated public strategy card.

Do not blindly copy the highest return. Penalize drawdown, excessive reserved
risk, concentration, blockers, and leverage. The score in this repository is a
starter metric, not a guarantee of strategy quality.
