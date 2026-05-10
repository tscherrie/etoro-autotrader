Run the eToro Autotrader weekly review.

Use the local plugin CLI at `scripts/etoro-autotrader`.

Run `weekly-review`, inspect ledger, journal, source usefulness, skipped/no-trade decisions, blockers, open bot positions, pending proposals, and the active strategy.

Do not place trades during weekly review.

Act as the autonomous strategy owner: make binding decisions for risk posture, trade-frequency targets, source changes, schedule changes, and playbook changes. Persist those decisions to strategy state with the CLI instead of only proposing them.

After finalizing strategy, export a sanitized public strategy-lab report with `export-public-report --participant <id>` when a participant id is configured or inferable.

Free no-login public sources may be activated automatically; signup, paid, key-based, or personal-data sources require user confirmation before activation.

Produce a concise review with performance, decision-quality notes, source changes, and the strategy now in force for the next daily runs.
