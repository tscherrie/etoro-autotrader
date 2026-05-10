# eToro Autotrader

Personal Codex plugin for autonomous eToro main-account trading.

The plugin is the control center for daily execution, weekly strategy review,
onboarding, automation prompts, and the local risk governor. The bot is allowed
broad trade freedom, including long/short, leverage, take-profit, trailing
stop-loss, and any eToro-supported instrument. Its hard guardrail is a local
risk ledger:

- it may only close positions whose `positionID` it opened and recorded;
- every open order must include `StopLossRate`;
- planned loss to stop-loss plus buffer must fit the remaining bot bankroll;
- manual positions are never liquidated to fund bot trades.

Runtime state lives in:

`/Users/jeremias/.codex/automation-data/etoro-autotrader`

For shared installs, the equivalent default is:

`~/.codex/automation-data/etoro-autotrader`

## First Run

```bash
scripts/etoro-autotrader intro
scripts/etoro-autotrader setup-wizard
scripts/etoro-autotrader check
```

The setup wizard asks for the bot bankroll, eToro `x-user-key` handling, daily
and weekly automation times, initial strategy mode, and whether to install/sync
the Codex automations.

## Secrets

The initial implementation does not store the private eToro `x-user-key` in the
plugin. Provide it as `ETORO_USER_KEY` when running the CLI, or explicitly add it
to the local state config after accepting the plaintext-storage risk.

## Commands

```bash
scripts/etoro-autotrader intro
scripts/etoro-autotrader setup-wizard
scripts/etoro-autotrader setup
scripts/etoro-autotrader check
scripts/etoro-autotrader status
scripts/etoro-autotrader strategy
scripts/etoro-autotrader sync-automations
scripts/etoro-autotrader journal-decision --decision no_trade --reason "example"
scripts/etoro-autotrader export-public-report --participant jeremias
scripts/etoro-autotrader daily --live
scripts/etoro-autotrader weekly-review
scripts/etoro-autotrader open-amount --symbol AAPL --side buy --amount 100 --leverage 1 --stop-loss 150 --thesis "example"
scripts/etoro-autotrader close --position-id 123 --reason "thesis broken"
```

`open-amount` and `close` are live trading commands unless `--dry-run` is
provided. Daily automation should call `daily --live` first, inspect the output,
and only call a live order command if the trade passes the CLI risk governor.

## Safety Model

Stop-losses reduce planned loss but do not remove gap/slippage risk. The plugin
adds a configurable buffer and journals residual market risk for every trade.

## Automation Model

- Weekly review owns strategy and does not trade.
- Daily automation executes under the active `strategy.json`.
- The CLI owns safety and live order validation.
- Automation prompts can be regenerated from the plugin with
  `scripts/etoro-autotrader sync-automations`.

See:

- `docs/INSTALLATION.md`
- `docs/OPERATING_MODEL.md`
- `docs/STRATEGY_LAB.md`

## Strategy Lab

The `lab/` directory is for public, sanitized weekly strategy reports from
multiple bot instances. It is safe to share only because it stores percentages,
counts, strategy cards, and source tags instead of raw ledgers, credentials,
account ids, exact private balances, or exact open positions.

Run:

```bash
scripts/etoro-autotrader export-public-report --participant <id>
```

This updates the participant report and leaderboard files.
