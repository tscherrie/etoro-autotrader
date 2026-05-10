import test from "node:test";
import assert from "node:assert/strict";
import {
  availableRiskBudget,
  automationDefinitions,
  calculateStopLossRisk,
  classifySourceProposal,
  defaultStrategy,
  scorePublicReport,
  validateCloseOwnership,
  validateOpenPlan
} from "../scripts/lib.mjs";

const config = {
  bot: {
    riskBufferPct: 0.01,
    minimumRiskBufferUsd: 2
  }
};

test("long risk uses exposure, stop distance, leverage, and buffer", () => {
  const risk = calculateStopLossRisk({
    side: "buy",
    amount: 1000,
    leverage: 2,
    entryRate: 100,
    stopLossRate: 90
  }, config);
  assert.equal(risk.exposureUsd, 2000);
  assert.equal(risk.rawLossUsd, 200);
  assert.equal(risk.bufferUsd, 20);
  assert.equal(risk.plannedLossUsd, 220);
});

test("short risk requires stop above entry", () => {
  const risk = calculateStopLossRisk({
    side: "sell",
    amount: 1000,
    leverage: 3,
    entryRate: 50,
    stopLossRate: 55
  }, config);
  assert.equal(risk.exposureUsd, 3000);
  assert.equal(risk.rawLossUsd, 300);
  assert.equal(risk.bufferUsd, 30);
  assert.equal(risk.plannedLossUsd, 330);
});

test("bad stop-loss direction is rejected", () => {
  assert.throws(() => calculateStopLossRisk({
    side: "buy",
    amount: 1000,
    leverage: 1,
    entryRate: 100,
    stopLossRate: 101
  }, config), /below the entry/);
});

test("budget cannot be exceeded", () => {
  const ledger = {
    bankrollUsd: 500,
    realizedPnlUsd: 0,
    openPositions: {
      "1": { reservedRiskUsd: 400 }
    },
    pendingOpenOrders: {}
  };
  assert.equal(availableRiskBudget(ledger), 100);
  assert.throws(() => validateOpenPlan({
    side: "buy",
    amount: 1000,
    leverage: 1,
    entryRate: 100,
    stopLossRate: 80
  }, ledger, config), /exceeds available/);
});

test("close ownership rejects manual positions", () => {
  assert.throws(() => validateCloseOwnership("999", {
    openPositions: {
      "123": { symbol: "AAPL" }
    }
  }), /non-bot-owned/);
});

test("free no-login sources are auto-addable and key sources require approval", () => {
  assert.equal(classifySourceProposal({ url: "https://example.com/rss" }).canAutoAdd, true);
  assert.equal(classifySourceProposal({ url: "https://example.com", requiresApiKey: true }).needsApproval, true);
});

test("default strategy makes weekly review the owner and daily runs aggressive", () => {
  const strategy = defaultStrategy();
  assert.equal(strategy.mode, "aggressive");
  assert.match(strategy.authority, /Weekly review owns strategy/);
  assert.equal(strategy.dailyMandate.targetNewTradesPerDailyRun.min, 1);
});

test("automation definitions include strategy handoff and CLI guardrails", () => {
  const definitions = automationDefinitions({
    cliPath: "/tmp/etoro-autotrader",
    cwd: "/tmp"
  });
  assert.equal(definitions.daily.id, "etoro-autotrader-daily");
  assert.match(definitions.daily.prompt, /active `strategy` object/);
  assert.match(definitions.daily.prompt, /Never place trades outside the CLI/);
  assert.match(definitions.weekly.prompt, /autonomous strategy owner/);
});

test("public report score rewards returns and exploration while penalizing risk", () => {
  const score = scorePublicReport({
    performance: {
      realizedReturnPct: 4,
      reservedRiskPctOfBankroll: 10
    },
    activity: {
      blockers: 1,
      opens: 2
    }
  });
  assert.equal(score, 2.95);
});
