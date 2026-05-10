# eToro Autotrader Installation

Use this flow when installing the plugin for a new Codex user or a new machine.

## 1. Intro

Run:

```bash
scripts/etoro-autotrader intro
```

This explains the trading model, state location, current credential status, and first-run commands.

## 2. Guided Setup

Run:

```bash
scripts/etoro-autotrader setup-wizard
```

The wizard asks for:

- bot risk bankroll in USD;
- eToro `x-user-key` handling;
- whether the key should be stored in local config or provided through an environment variable;
- daily automation time;
- weekly review time;
- initial strategy mode;
- whether Codex daily and weekly automations should be installed.

For shared installs, prefer environment-variable credentials unless the user explicitly accepts local plaintext storage.

## 3. Verification

Run:

```bash
scripts/etoro-autotrader check
```

This verifies local state, credential presence, API authentication, portfolio reads, and ledger health.

## 4. Daily and Weekly Flow

Daily execution:

```bash
scripts/etoro-autotrader daily --live
```

Weekly strategy review:

```bash
scripts/etoro-autotrader weekly-review
```

Automation prompts can be regenerated from the plugin with:

```bash
scripts/etoro-autotrader sync-automations
```

Use `--dry-run` first to preview target files.

## 5. Credential Notes

The private eToro user key can be supplied with:

```bash
export ETORO_USER_KEY="..."
```

or through `setup-wizard` if the user approves local plaintext config storage. Do not commit or share `config.json` when it contains a private key.
