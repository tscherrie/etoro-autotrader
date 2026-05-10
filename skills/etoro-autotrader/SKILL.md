---
name: etoro-autotrader
description: Use the local eToro Autotrader plugin to run daily autonomous trading, check status, execute bot-owned trades, and perform weekly review. Use when Jeremias asks about eToro autotrading, the trading bot, bot bankroll, bot-owned positions, daily trading automation, or weekly trading review.
---

# eToro Autotrader

Use the local CLI:

`/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader`

State is stored in:

`/Users/jeremias/.codex/automation-data/etoro-autotrader`

The plugin is the canonical control center for onboarding, automations, rules,
strategy, and local safety checks. Runtime state lives in the state directory.

## Operating Rules

- Trade through the main eToro API, not the Agent Portfolio API.
- The bot bankroll is a risk budget, initially USD 5,000.
- The bot may use long/short, leverage, take-profit, trailing stop-loss, and any eToro-supported instrument.
- Never close or reduce a position unless its `positionID` appears in the bot ledger.
- Never open a position without a `StopLossRate`.
- Always use the CLI for live orders so the risk governor can validate the trade.
- If the CLI reports a ledger mismatch, stale/invalid data, eToro rejection, or insufficient risk budget, stop trading and report the blocker.
- Manual positions are off limits. Do not liquidate them to fund bot trades.
- Do not reveal the private `x-user-key` in user-facing output.
- Provide credentials through `ETORO_USER_KEY` or a user-approved local config entry.
- Weekly review owns the active strategy and persists binding decisions to
  `strategy.json`; daily automation executes under that strategy.

## Setup and Onboarding

For a new install or a shared plugin recipient, start with:

`/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader intro`

Then run:

`/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader setup-wizard`

The wizard asks for bot bankroll, eToro user-key handling, schedule, strategy
mode, and whether to install/sync Codex automations. Prefer environment-variable
credentials unless the user explicitly approves local plaintext storage.

Automation prompts can be regenerated from the plugin with:

`/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader sync-automations`

Public strategy-lab reports can be exported with:

`/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader export-public-report --participant <id>`

These reports are sanitized and must not include raw ledgers, API keys, account
ids, exact private balances, exact open positions, or manual portfolio details.

## Daily Live Trading Flow

1. Run:

   `/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader daily --live`

2. Read the generated market context, ledger, source summary, and blockers.
3. Read the generated `strategy` object and treat it as binding. The current default posture is aggressive: look for valid trades when risk budget allows.
4. For a live open, call `open-amount` with symbol, side, amount, leverage, stop-loss, optional take-profit/trailing stop, and a concise thesis.
5. For a live close, call `close` only for a bot-owned `positionID`.
6. If no trade is taken, record the reason with `journal-decision --decision no_trade --reason ...`.
7. Report only executed trades or blockers to Jeremias.

Example open:

```bash
/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader open-amount \
  --symbol AAPL \
  --side buy \
  --amount 250 \
  --leverage 2 \
  --stop-loss 170 \
  --take-profit 210 \
  --thesis "Momentum after earnings; invalidated below stop."
```

Use `--dry-run` first when exploring an unfamiliar instrument or stop-loss shape.

## Weekly Review Flow

Run:

`/Users/jeremias/.codex/plugins/personal/plugins/etoro-autotrader/scripts/etoro-autotrader weekly-review`

Review the journal, performance, source usefulness, skipped trades, blockers, and strategy quality. Weekly review should independently decide and persist:

- new free/no-login data sources to activate automatically;
- schedule changes;
- strategy changes.

Signup, paid, key-based, or personal-data sources still require Jeremias approval before activation.

For shared strategy-lab use, weekly review should also export a sanitized public
report after strategy decisions are finalized.

## Source Policy

Free/no-login public sources may be added automatically. Sources requiring signup, API keys, payment, or personal data must become pending proposals first.

Seeded sources include ZEIT Wirtschaft/Politik/Digital, Hacker News, SEC company facts/submissions entrypoints, earnings calendar entrypoints, and market/central-bank RSS sources.
