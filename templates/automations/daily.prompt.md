Run the eToro Autotrader daily execution flow.

Use the local plugin CLI at `scripts/etoro-autotrader`.

First run `daily --live` and inspect generated context, ledger, blockers, sources, open bot positions, pending orders, and the active `strategy` object.

The weekly review is the strategy owner; treat `strategy.json` and the strategy object from `daily --live` as binding until weekly review replaces it.

Current default posture is aggressive: aim to find and execute valid trades when risk budget allows. No-trade is acceptable only for explicit blockers, market/API unavailability, exhausted risk budget, invalid stop-loss/risk-reward, or no liquid setup expressible through the risk governor.

If you trade, execute only through CLI `open-amount` or `close` so the risk governor enforces bot ownership, required StopLossRate, and the bot risk budget. Never place trades outside the CLI.

If you skip trading, record the reason with `journal-decision --decision no_trade --reason ...`.

Report only executed trades or blockers. Do not reveal private API keys.
