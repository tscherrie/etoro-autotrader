# eToro Autotrader Operating Model

This plugin is the control center for a Codex-driven eToro trading system.

## Roles

- Weekly review owns strategy. It reviews performance, source quality, journal quality, schedule, and risk posture. It does not place trades. It persists binding decisions into `strategy.json`.
- Daily automation owns execution. It runs `daily --live`, reads the active strategy, ledger, blockers, sources, and open bot positions, then may open or close bot-owned positions through this CLI.
- The CLI owns safety. All live orders must go through `open-amount` or `close` so the risk governor can enforce stop-loss, ownership, and remaining risk budget.

## State

Runtime state lives outside the plugin by default:

`~/.codex/automation-data/etoro-autotrader`

Important files:

- `config.json`: eToro API settings, bankroll, and automation schedule.
- `ledger.json`: bot-owned positions, pending orders, realized PnL, and reserved risk.
- `strategy.json`: active weekly strategy that daily runs must follow.
- `journal.jsonl`: checks, daily contexts, trade events, weekly reviews, strategy changes, and no-trade decisions.
- `source_registry.json`: active market/news sources.
- `pending_proposals.json`: sources requiring signup, payment, API keys, or personal data.

## Strategy Contract

The weekly review may independently choose strategy settings inside the configured bankroll and risk governor. The daily automation should treat that strategy as binding until replaced.

The default posture is aggressive: daily runs should look for valid trades when risk budget allows. A no-trade decision should have a concrete journaled reason such as blocker, market/API unavailability, exhausted budget, invalid stop-loss/risk-reward, or no liquid setup expressible through the risk governor.

## Source Policy

Free no-login public sources may be activated automatically. Sources requiring signup, payment, API keys, or personal data must be written as pending proposals and require user confirmation.

## Hard Rules

- Never trade outside this CLI.
- Never open without `StopLossRate`.
- Never close a position unless its `positionID` exists in the bot ledger.
- Never reveal private API keys in user-facing output.
- Stop-losses reduce planned loss but cannot remove gap/slippage risk.
