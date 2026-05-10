import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";

export const PLUGIN_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export const CLI_PATH = path.join(PLUGIN_ROOT, "scripts", "etoro-autotrader");
export const CODEX_HOME = process.env.CODEX_HOME || path.join(os.homedir(), ".codex");

export const STATE_DIR =
  process.env.ETORO_AUTOTRADER_STATE_DIR ||
  path.join(CODEX_HOME, "automation-data", "etoro-autotrader");

export const DEFAULT_PUBLIC_KEY =
  "sdgdskldFPLGfjHn1421dgnlxdGTbngdflg6290bRjslfihsjhSDsdgGHH25hjf";

export const paths = {
  config: path.join(STATE_DIR, "config.json"),
  ledger: path.join(STATE_DIR, "ledger.json"),
  journal: path.join(STATE_DIR, "journal.jsonl"),
  sources: path.join(STATE_DIR, "source_registry.json"),
  proposals: path.join(STATE_DIR, "pending_proposals.json"),
  strategy: path.join(STATE_DIR, "strategy.json"),
  memory: path.join(STATE_DIR, "automation-memory.md"),
  dailyContext: path.join(STATE_DIR, "daily-context.json")
};

export const automationIds = {
  daily: "etoro-autotrader-daily",
  weekly: "etoro-autotrader-weekly-review"
};

export const labPaths = {
  root: path.join(PLUGIN_ROOT, "lab"),
  participants: path.join(PLUGIN_ROOT, "lab", "participants"),
  leaderboard: path.join(PLUGIN_ROOT, "lab", "leaderboard")
};

export function nowIso() {
  return new Date().toISOString();
}

export async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT" && fallback !== undefined) return structuredClone(fallback);
    throw error;
  }
}

export async function writeJson(file, value) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`);
  await fs.rename(tmp, file);
}

export async function appendJournal(event) {
  await fs.mkdir(path.dirname(paths.journal), { recursive: true });
  const entry = { ts: nowIso(), ...event };
  await fs.appendFile(paths.journal, `${JSON.stringify(entry)}\n`);
  return entry;
}

export function defaultConfig() {
  return {
    version: 1,
    createdAt: nowIso(),
    etoro: {
      baseUrl: "https://public-api.etoro.com/api/v1",
      environment: "real",
      apiKey: DEFAULT_PUBLIC_KEY,
      userKey: null,
      userKeyEnv: "ETORO_USER_KEY",
      userKeySource: "environment-or-user-approved-local-config"
    },
    bot: {
      bankrollUsd: 5000,
      riskBufferPct: 0.0075,
      minimumRiskBufferUsd: 2,
      requireStopLoss: true,
      allowShorts: true,
      allowLeverage: true,
      allowAnySupportedInstrument: true
    },
    automation: {
      timezone: "Europe/Sofia",
      dailyDefaultTime: "16:45",
      weeklyReviewTime: "Sunday 19:30",
      allowNextRunAdjustment: true,
      liveImmediately: true
    },
    news: {
      allowFreeNoLoginAutoAdd: true,
      proposalRequiredForSignupCostOrPersonalData: true
    },
    reporting: {
      mode: "trades_and_weekly",
      destination: "whatsapp_if_available_else_output"
    }
  };
}

export function defaultLedger() {
  return {
    version: 1,
    bankrollUsd: 5000,
    realizedPnlUsd: 0,
    openPositions: {},
    pendingOpenOrders: {},
    pendingCloseOrders: {},
    closedPositions: [],
    paused: { active: false, reason: null },
    updatedAt: nowIso()
  };
}

export function defaultStrategy() {
  return {
    version: 1,
    updatedAt: nowIso(),
    updatedBy: "weekly-review",
    mode: "aggressive",
    authority: "Weekly review owns strategy decisions autonomously; daily automation must follow the active strategy until replaced.",
    objective: "Increase trade frequency and accept higher win/loss variance while staying inside the bot ledger and risk governor.",
    dailyMandate: {
      defaultBias: "trade_when_valid_setup_exists",
      noTradeThreshold: "No-trade is allowed only for explicit blockers, market/API unavailability, exhausted risk budget, or no setup that can be expressed with a valid stop-loss.",
      targetConcurrentPositions: { min: 2, max: 5 },
      targetNewTradesPerWeek: { min: 2, max: 5 },
      targetNewTradesPerDailyRun: { min: 1, max: 2 }
    },
    risk: {
      perTradePlannedLossUsd: { targetMin: 150, targetMax: 350, hardMax: 500 },
      targetReservedRiskPctOfBankroll: { min: 0.25, max: 0.55 },
      hardReservedRiskCapPctOfBankroll: 0.7,
      maxLeverage: 5,
      minimumRewardToRisk: 1.8,
      preferredRewardToRisk: 2.5,
      requireStopLoss: true
    },
    playbook: [
      "Prefer liquid, high-beta instruments with a clear catalyst or momentum thesis.",
      "Use long or short positions; do not require perfect conviction when risk/reward and stop placement are valid.",
      "Use dry-run for unfamiliar instruments, then execute live through open-amount if the risk governor passes.",
      "Scale risk toward the target range while existing reserved risk is below 25% of bankroll.",
      "Close or reduce only bot-owned positions when the thesis breaks, stop risk becomes invalid, or capital has a stronger replacement setup."
    ],
    journalRequirements: [
      "Record no-trade or skipped-trade decisions with journal-decision and a concrete reason.",
      "Include source or market-context attribution in every open thesis."
    ]
  };
}

export async function ensureState() {
  await fs.mkdir(STATE_DIR, { recursive: true });
  await ensureJsonFile(paths.config, defaultConfig());
  await ensureJsonFile(paths.ledger, defaultLedger());
  await ensureJsonFile(paths.sources, { version: 1, sources: [] });
  await ensureJsonFile(paths.proposals, { version: 1, proposals: [] });
  await ensureJsonFile(paths.strategy, defaultStrategy());
  try {
    await fs.access(paths.journal);
  } catch {
    await fs.writeFile(paths.journal, "");
  }
}

async function ensureJsonFile(file, fallback) {
  try {
    await fs.access(file);
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    await writeJson(file, fallback);
  }
}

export async function loadConfig() {
  const config = await readJson(paths.config, defaultConfig());
  if (!config.etoro.apiKey) config.etoro.apiKey = DEFAULT_PUBLIC_KEY;
  return config;
}

export function getUserKey(config) {
  const envName = config.etoro.userKeyEnv || "ETORO_USER_KEY";
  return process.env[envName] || config.etoro.userKey || null;
}

export async function loadLedger() {
  const ledger = await readJson(paths.ledger, defaultLedger());
  ledger.openPositions ||= {};
  ledger.pendingOpenOrders ||= {};
  ledger.pendingCloseOrders ||= {};
  ledger.closedPositions ||= [];
  ledger.paused ||= { active: false, reason: null };
  return ledger;
}

export async function loadStrategy() {
  return readJson(paths.strategy, defaultStrategy());
}

export async function saveStrategy(strategy, updatedBy = "weekly-review") {
  const next = {
    ...defaultStrategy(),
    ...strategy,
    updatedAt: nowIso(),
    updatedBy
  };
  await writeJson(paths.strategy, next);
  await appendJournal({
    type: "strategy_updated",
    updatedBy,
    mode: next.mode,
    objective: next.objective
  });
  return next;
}

export async function saveLedger(ledger) {
  ledger.updatedAt = nowIso();
  await writeJson(paths.ledger, ledger);
}

export function sumReservedRisk(ledger) {
  const open = Object.values(ledger.openPositions || {}).reduce(
    (sum, item) => sum + Number(item.reservedRiskUsd || 0),
    0
  );
  const pending = Object.values(ledger.pendingOpenOrders || {}).reduce(
    (sum, item) => sum + Number(item.reservedRiskUsd || 0),
    0
  );
  return Number((open + pending).toFixed(4));
}

export function availableRiskBudget(ledger) {
  return Number(
    (Number(ledger.bankrollUsd || 0) + Number(ledger.realizedPnlUsd || 0) - sumReservedRisk(ledger)).toFixed(4)
  );
}

export function normalizeTradePlan(plan) {
  const normalized = {
    ...plan,
    isBuy: typeof plan.isBuy === "boolean" ? plan.isBuy : String(plan.side || "buy").toLowerCase() !== "sell",
    leverage: Number(plan.leverage ?? 1),
    amount: plan.amount == null ? null : Number(plan.amount),
    amountInUnits: plan.amountInUnits == null ? null : Number(plan.amountInUnits),
    entryRate: Number(plan.entryRate),
    stopLossRate: plan.stopLossRate == null ? null : Number(plan.stopLossRate),
    takeProfitRate: plan.takeProfitRate == null ? null : Number(plan.takeProfitRate)
  };
  return normalized;
}

export function calculateStopLossRisk(plan, config = defaultConfig()) {
  const p = normalizeTradePlan(plan);
  if (!Number.isFinite(p.entryRate) || p.entryRate <= 0) {
    throw new Error("entryRate must be a positive number");
  }
  if (p.stopLossRate == null || !Number.isFinite(p.stopLossRate) || p.stopLossRate <= 0) {
    throw new Error("StopLossRate is required and must be positive");
  }
  if (!Number.isFinite(p.leverage) || p.leverage <= 0) {
    throw new Error("leverage must be a positive number");
  }
  if (p.isBuy && p.stopLossRate >= p.entryRate) {
    throw new Error("Long stop-loss must be below the entry rate");
  }
  if (!p.isBuy && p.stopLossRate <= p.entryRate) {
    throw new Error("Short stop-loss must be above the entry rate");
  }
  const hasAmount = Number.isFinite(p.amount) && p.amount > 0;
  const hasUnits = Number.isFinite(p.amountInUnits) && p.amountInUnits > 0;
  if (!hasAmount && !hasUnits) {
    throw new Error("Either amount or amountInUnits is required");
  }
  const exposureUsd = hasAmount
    ? p.amount * p.leverage
    : p.amountInUnits * p.entryRate * p.leverage;
  const distancePct = Math.abs(p.entryRate - p.stopLossRate) / p.entryRate;
  const rawLossUsd = exposureUsd * distancePct;
  const bufferPct = Number(config.bot?.riskBufferPct ?? 0.0075);
  const minimumBuffer = Number(config.bot?.minimumRiskBufferUsd ?? 2);
  const bufferUsd = Math.max(minimumBuffer, exposureUsd * bufferPct);
  const plannedLossUsd = rawLossUsd + bufferUsd;
  return {
    entryRate: p.entryRate,
    stopLossRate: p.stopLossRate,
    isBuy: p.isBuy,
    leverage: p.leverage,
    exposureUsd: roundMoney(exposureUsd),
    distancePct: Number(distancePct.toFixed(8)),
    rawLossUsd: roundMoney(rawLossUsd),
    bufferUsd: roundMoney(bufferUsd),
    plannedLossUsd: roundMoney(plannedLossUsd)
  };
}

export function validateOpenPlan(plan, ledger, config = defaultConfig()) {
  const risk = calculateStopLossRisk(plan, config);
  const available = availableRiskBudget(ledger);
  if (risk.plannedLossUsd > available) {
    throw new Error(
      `Planned risk ${risk.plannedLossUsd} exceeds available bot risk budget ${available}`
    );
  }
  return { ok: true, risk, availableRiskBudgetUsd: available };
}

export function validateCloseOwnership(positionId, ledger) {
  const key = String(positionId);
  if (!ledger.openPositions?.[key]) {
    throw new Error(`Refusing to close non-bot-owned positionID ${key}`);
  }
  return ledger.openPositions[key];
}

export function classifySourceProposal(source) {
  const needsApproval = Boolean(
    source.requiresSignup ||
      source.requiresPayment ||
      source.requiresApiKey ||
      source.requiresPersonalData
  );
  return {
    canAutoAdd: !needsApproval,
    needsApproval,
    reason: needsApproval
      ? "Source requires signup, payment, API key, or personal data"
      : "Free no-login source"
  };
}

export async function etoroFetch(config, method, endpoint, body = undefined) {
  const userKey = getUserKey(config);
  if (!userKey) {
    throw new Error(
      `Missing eToro user key. Set ${config.etoro.userKeyEnv || "ETORO_USER_KEY"} or add a user-approved local config entry.`
    );
  }
  const url = endpoint.startsWith("http")
    ? endpoint
    : `${config.etoro.baseUrl}${endpoint}`;
  const response = await fetch(url, {
    method,
    headers: {
      "content-type": "application/json",
      "x-request-id": randomUUID(),
      "x-api-key": config.etoro.apiKey || DEFAULT_PUBLIC_KEY,
      "x-user-key": userKey
    },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const text = await response.text();
  let parsed = null;
  if (text.trim()) {
    try {
      parsed = JSON.parse(text);
    } catch {
      parsed = { raw: text };
    }
  }
  if (!response.ok) {
    const error = new Error(`eToro API ${method} ${endpoint} failed with HTTP ${response.status}`);
    error.status = response.status;
    error.body = parsed;
    throw error;
  }
  return parsed;
}

export async function getPnl(config) {
  return etoroFetch(config, "GET", "/trading/info/real/pnl");
}

export async function getMe(config) {
  return etoroFetch(config, "GET", "/me");
}

export async function resolveInstrument(config, symbol) {
  const data = await etoroFetch(
    config,
    "GET",
    `/market-data/search?internalSymbolFull=${encodeURIComponent(symbol)}`
  );
  const items = data.items || data.instruments || data.instrumentDisplayDatas || [];
  const exact = items.find((item) => {
    const full = item.internalSymbolFull || item.symbolFull || item.symbol || item.ticker;
    return String(full).toUpperCase() === String(symbol).toUpperCase();
  });
  const item = exact || items[0];
  if (!item) throw new Error(`No eToro instrument found for ${symbol}`);
  const instrumentID = item.instrumentId ?? item.instrumentID;
  if (!instrumentID) throw new Error(`Instrument search for ${symbol} did not return instrumentId`);
  return {
    instrumentID,
    symbol: item.internalSymbolFull || item.symbolFull || symbol,
    name: item.instrumentDisplayName || item.name || symbol,
    raw: item
  };
}

export async function getRate(config, instrumentID, isBuy = true) {
  const data = await etoroFetch(
    config,
    "GET",
    `/market-data/instruments/rates?instrumentIds=${encodeURIComponent(instrumentID)}`
  );
  const items = data.rates || data.instrumentRates || data.items || data.instrumentDisplayDatas || [];
  const item =
    items.find((candidate) => String(candidate.instrumentID ?? candidate.instrumentId) === String(instrumentID)) ||
    items[0] ||
    data;
  const preferred = isBuy
    ? ["ask", "Ask", "buy", "Buy", "askRate", "AskRate", "rate", "Rate", "last", "Last", "closeRate"]
    : ["bid", "Bid", "sell", "Sell", "bidRate", "BidRate", "rate", "Rate", "last", "Last", "closeRate"];
  for (const key of preferred) {
    const value = Number(item?.[key]);
    if (Number.isFinite(value) && value > 0) return value;
  }
  throw new Error(`Could not extract current rate for instrument ${instrumentID}`);
}

export async function reconcileLedger(config, ledger) {
  const pnl = await getPnl(config);
  const positions = pnl.clientPortfolio?.positions || [];
  const seen = new Set();
  for (const position of positions) {
    const orderID = String(position.orderID ?? position.orderId ?? "");
    const positionID = String(position.positionID ?? position.positionId ?? "");
    if (!positionID) continue;
    seen.add(positionID);
    const pending = orderID ? ledger.pendingOpenOrders?.[orderID] : null;
    if (pending && !ledger.openPositions[positionID]) {
      ledger.openPositions[positionID] = {
        ...pending,
        positionID,
        orderID,
        openedAt: position.openDateTime || nowIso(),
        instrumentID: position.instrumentID,
        units: position.units,
        amount: position.amount
      };
      delete ledger.pendingOpenOrders[orderID];
      await appendJournal({
        type: "position_reconciled",
        positionID,
        orderID,
        symbol: pending.symbol,
        reservedRiskUsd: pending.reservedRiskUsd
      });
    }
  }
  for (const [positionID, tracked] of Object.entries(ledger.openPositions || {})) {
    if (!seen.has(String(positionID)) && ledger.pendingCloseOrders?.[positionID]) {
      ledger.closedPositions.push({
        ...tracked,
        closedAt: nowIso(),
        closeReason: ledger.pendingCloseOrders[positionID].reason || "closed"
      });
      delete ledger.openPositions[positionID];
      delete ledger.pendingCloseOrders[positionID];
      await appendJournal({ type: "position_closed_reconciled", positionID, symbol: tracked.symbol });
    }
  }
  await saveLedger(ledger);
  return { pnl, ledger };
}

export async function openAmount(config, ledger, order) {
  if (ledger.paused?.active) throw new Error(`Trading paused: ${ledger.paused.reason || "unknown reason"}`);
  const instrument = order.instrumentID
    ? { instrumentID: order.instrumentID, symbol: order.symbol || String(order.instrumentID), name: order.symbol || String(order.instrumentID) }
    : await resolveInstrument(config, order.symbol);
  const isBuy = String(order.side || "buy").toLowerCase() !== "sell";
  const entryRate = order.entryRate ? Number(order.entryRate) : await getRate(config, instrument.instrumentID, isBuy);
  const plan = {
    ...order,
    instrumentID: instrument.instrumentID,
    symbol: instrument.symbol,
    isBuy,
    entryRate,
    amount: Number(order.amount),
    leverage: Number(order.leverage || 1),
    stopLossRate: Number(order.stopLossRate)
  };
  const validation = validateOpenPlan(plan, ledger, config);
  if (order.dryRun) {
    return { dryRun: true, instrument, plan, validation };
  }
  const body = {
    InstrumentID: Number(instrument.instrumentID),
    IsBuy: isBuy,
    Leverage: Number(plan.leverage),
    Amount: Number(plan.amount),
    StopLossRate: Number(plan.stopLossRate)
  };
  if (order.takeProfitRate != null) body.TakeProfitRate = Number(order.takeProfitRate);
  if (order.isTslEnabled != null) body.IsTslEnabled = Boolean(order.isTslEnabled);
  const response = await etoroFetch(config, "POST", "/trading/execution/market-open-orders/by-amount", body);
  const orderForOpen = response.orderForOpen || response;
  const orderID = String(orderForOpen.orderID || orderForOpen.orderId || response.token || randomUUID());
  ledger.pendingOpenOrders[orderID] = {
    createdAt: nowIso(),
    orderID,
    instrumentID: instrument.instrumentID,
    symbol: instrument.symbol,
    instrumentName: instrument.name,
    side: isBuy ? "buy" : "sell",
    amount: Number(plan.amount),
    leverage: Number(plan.leverage),
    stopLossRate: Number(plan.stopLossRate),
    takeProfitRate: order.takeProfitRate == null ? null : Number(order.takeProfitRate),
    isTslEnabled: Boolean(order.isTslEnabled),
    entryRate,
    reservedRiskUsd: validation.risk.plannedLossUsd,
    risk: validation.risk,
    thesis: order.thesis || null,
    residualRisk: "Stop-loss cannot fully eliminate gap/slippage risk."
  };
  await saveLedger(ledger);
  await appendJournal({
    type: "open_order_executed",
    orderID,
    symbol: instrument.symbol,
    side: isBuy ? "buy" : "sell",
    amount: Number(plan.amount),
    leverage: Number(plan.leverage),
    stopLossRate: Number(plan.stopLossRate),
    reservedRiskUsd: validation.risk.plannedLossUsd,
    thesis: order.thesis || null
  });
  return { response, orderID, instrument, validation };
}

export async function closePosition(config, ledger, close) {
  const positionID = String(close.positionID);
  const owned = validateCloseOwnership(positionID, ledger);
  if (close.dryRun) return { dryRun: true, owned };
  const body = {
    InstrumentId: Number(owned.instrumentID),
    UnitsToDeduct: close.unitsToDeduct == null ? null : Number(close.unitsToDeduct)
  };
  const response = await etoroFetch(
    config,
    "POST",
    `/trading/execution/market-close-orders/positions/${encodeURIComponent(positionID)}`,
    body
  );
  ledger.pendingCloseOrders[positionID] = {
    requestedAt: nowIso(),
    positionID,
    unitsToDeduct: body.UnitsToDeduct,
    reason: close.reason || "bot close"
  };
  await saveLedger(ledger);
  await appendJournal({
    type: "close_order_executed",
    positionID,
    symbol: owned.symbol,
    unitsToDeduct: body.UnitsToDeduct,
    reason: close.reason || null
  });
  return { response, owned };
}

export async function collectNews(limitPerSource = 5) {
  const registry = await readJson(paths.sources, { version: 1, sources: [] });
  const active = registry.sources.filter((source) => source.active && source.type === "rss");
  const results = [];
  for (const source of active) {
    try {
      const response = await fetch(source.url, {
        headers: { "user-agent": "Codex eToro Autotrader/0.1" }
      });
      const text = await response.text();
      const items = parseRssItems(text).slice(0, limitPerSource);
      results.push({ source: source.id, name: source.name, ok: true, items });
    } catch (error) {
      results.push({ source: source.id, name: source.name, ok: false, error: error.message });
    }
  }
  return results;
}

export function parseRssItems(xml) {
  const itemBlocks = [...xml.matchAll(/<item\b[\s\S]*?<\/item>/gi)].map((m) => m[0]);
  const atomBlocks = itemBlocks.length ? [] : [...xml.matchAll(/<entry\b[\s\S]*?<\/entry>/gi)].map((m) => m[0]);
  return [...itemBlocks, ...atomBlocks].map((block) => ({
    title: decodeXml(extractTag(block, "title") || ""),
    link: decodeXml(extractTag(block, "link") || extractAtomLink(block) || ""),
    published: decodeXml(extractTag(block, "pubDate") || extractTag(block, "updated") || extractTag(block, "published") || "")
  })).filter((item) => item.title);
}

function extractTag(block, tag) {
  const match = block.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  return match ? match[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim() : null;
}

function extractAtomLink(block) {
  const match = block.match(/<link[^>]*href=["']([^"']+)["'][^>]*>/i);
  return match ? match[1] : null;
}

function decodeXml(value) {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

export async function dailyContext({ live = false } = {}) {
  const config = await loadConfig();
  const ledger = await loadLedger();
  const strategy = await loadStrategy();
  let pnlSummary = null;
  let blockers = [];
  try {
    const { pnl } = await reconcileLedger(config, ledger);
    pnlSummary = summarizePnl(pnl);
  } catch (error) {
    blockers.push(redactError(error));
  }
  const sources = await collectNews(4);
  const freshLedger = await loadLedger();
  const context = {
    generatedAt: nowIso(),
    live,
    bankrollUsd: freshLedger.bankrollUsd,
    realizedPnlUsd: freshLedger.realizedPnlUsd,
    reservedRiskUsd: sumReservedRisk(freshLedger),
    availableRiskBudgetUsd: availableRiskBudget(freshLedger),
    botOpenPositions: Object.values(freshLedger.openPositions || {}).map((p) => ({
      positionID: p.positionID,
      symbol: p.symbol,
      side: p.side,
      reservedRiskUsd: p.reservedRiskUsd,
      thesis: p.thesis
    })),
    pendingOpenOrders: Object.values(freshLedger.pendingOpenOrders || {}).map((p) => ({
      orderID: p.orderID,
      symbol: p.symbol,
      side: p.side,
      reservedRiskUsd: p.reservedRiskUsd,
      thesis: p.thesis
    })),
    strategy,
    pnlSummary,
    blockers,
    sources
  };
  await writeJson(paths.dailyContext, context);
  await appendJournal({ type: "daily_context_generated", live, blockers });
  return context;
}

export async function weeklyReviewData() {
  const ledger = await loadLedger();
  const registry = await readJson(paths.sources, { version: 1, sources: [] });
  const strategy = await loadStrategy();
  const journalText = await fs.readFile(paths.journal, "utf8").catch(() => "");
  const since = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const recentEvents = journalText
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter((event) => event && Date.parse(event.ts) >= since);
  const summary = {
    generatedAt: nowIso(),
    bankrollUsd: ledger.bankrollUsd,
    realizedPnlUsd: ledger.realizedPnlUsd,
    reservedRiskUsd: sumReservedRisk(ledger),
    availableRiskBudgetUsd: availableRiskBudget(ledger),
    openBotPositions: Object.keys(ledger.openPositions || {}).length,
    pendingOpenOrders: Object.keys(ledger.pendingOpenOrders || {}).length,
    pendingCloseOrders: Object.keys(ledger.pendingCloseOrders || {}).length,
    recentEventCounts: countBy(recentEvents, "type"),
    activeSources: registry.sources.filter((s) => s.active).map((s) => ({
      id: s.id,
      name: s.name,
      tags: s.tags,
      usefulnessScore: s.usefulnessScore || 0
    })),
    strategy,
    reviewPrompts: [
      "Which decisions were good ex ante, regardless of outcome?",
      "Which sources produced actual signal versus noise?",
      "Should tomorrow's schedule change based on market events?",
      "Are there pending proposals that need user confirmation?"
    ]
  };
  await appendJournal({ type: "weekly_review_generated", summary });
  return summary;
}

export async function exportPublicLabReport(options = {}) {
  const participantId = sanitizeParticipantId(
    options.participant || process.env.ETORO_AUTOTRADER_PARTICIPANT || os.userInfo().username || "local-agent"
  );
  const period = options.period || currentIsoWeek();
  const ledger = await loadLedger();
  const strategy = await loadStrategy();
  const registry = await readJson(paths.sources, { version: 1, sources: [] });
  const events = await readJournalEvents();
  const weekEvents = events.filter((event) => event.ts && isoWeekFromDate(new Date(event.ts)) === period);
  const participantDir = path.join(labPaths.participants, participantId);
  const reportsDir = path.join(participantDir, "reports");
  const activeStrategyPath = path.join(participantDir, "active-strategy.json");
  const reportPath = path.join(reportsDir, `${period}.json`);
  const indexPath = path.join(participantDir, "index.json");
  const strategyCard = buildStrategyCard(strategy, participantId);
  const report = buildPublicReport({ participantId, period, ledger, strategy, registry, events: weekEvents });
  const index = {
    participantId,
    updatedAt: nowIso(),
    activeStrategy: path.relative(labPaths.root, activeStrategyPath),
    latestReport: path.relative(labPaths.root, reportPath)
  };

  if (!options.dryRun) {
    await writeJson(activeStrategyPath, strategyCard);
    await writeJson(reportPath, report);
    await writeJson(indexPath, index);
    await updateLabLeaderboard(period);
    await appendJournal({
      type: "public_lab_report_exported",
      participantId,
      period,
      reportPath: path.relative(PLUGIN_ROOT, reportPath)
    });
  }

  return {
    participantId,
    period,
    dryRun: Boolean(options.dryRun),
    files: {
      activeStrategy: activeStrategyPath,
      report: reportPath,
      index: indexPath,
      leaderboard: path.join(labPaths.leaderboard, `${period}.json`)
    },
    strategyCard,
    report
  };
}

export function buildStrategyCard(strategy, participantId) {
  return {
    schemaVersion: 1,
    participantId,
    updatedAt: nowIso(),
    strategy: {
      mode: strategy.mode,
      objective: strategy.objective,
      dailyMandate: strategy.dailyMandate,
      risk: strategy.risk,
      playbook: strategy.playbook,
      journalRequirements: strategy.journalRequirements
    },
    privacy: {
      excludes: [
        "api keys",
        "account ids",
        "raw ledger",
        "exact private balances",
        "exact open positions"
      ]
    }
  };
}

export function buildPublicReport({ participantId, period, ledger, strategy, registry, events }) {
  const bankroll = Number(ledger.bankrollUsd || 0);
  const reservedRisk = sumReservedRisk(ledger);
  const realizedPnl = Number(ledger.realizedPnlUsd || 0);
  const tradeEvents = events.filter((event) => /open_order_executed|close_order_executed/.test(event.type || ""));
  const openEvents = events.filter((event) => event.type === "open_order_executed");
  const closeEvents = events.filter((event) => event.type === "close_order_executed");
  const noTradeEvents = events.filter((event) => event.type === "decision_recorded" && event.decision === "no_trade");
  const blockerEvents = events.filter((event) => Array.isArray(event.blockers) && event.blockers.length > 0);
  const report = {
    schemaVersion: 1,
    generatedAt: nowIso(),
    participantId,
    period,
    strategy: {
      mode: strategy.mode,
      objective: strategy.objective,
      targetNewTradesPerWeek: strategy.dailyMandate?.targetNewTradesPerWeek || null,
      targetConcurrentPositions: strategy.dailyMandate?.targetConcurrentPositions || null,
      maxLeverage: strategy.risk?.maxLeverage || null,
      hardReservedRiskCapPctOfBankroll: strategy.risk?.hardReservedRiskCapPctOfBankroll || null
    },
    activity: {
      tradeEvents: tradeEvents.length,
      opens: openEvents.length,
      closes: closeEvents.length,
      noTradeDecisions: noTradeEvents.length,
      blockers: blockerEvents.length,
      openBotPositions: Object.keys(ledger.openPositions || {}).length,
      pendingOpenOrders: Object.keys(ledger.pendingOpenOrders || {}).length,
      pendingCloseOrders: Object.keys(ledger.pendingCloseOrders || {}).length
    },
    performance: {
      realizedReturnPct: percent(realizedPnl, bankroll),
      reservedRiskPctOfBankroll: percent(reservedRisk, bankroll),
      score: 0,
      scoreMethod: "realizedReturnPct - reservedRiskPctOfBankroll*0.10 - blockers*0.25 + opens*0.10"
    },
    sources: {
      activeCount: (registry.sources || []).filter((source) => source.active).length,
      usefulCount: (registry.sources || []).filter((source) => Number(source.usefulnessScore || 0) > 0).length,
      tags: [...new Set((registry.sources || []).flatMap((source) => source.tags || []))].sort()
    },
    privacy: {
      sanitized: true,
      excludes: [
        "api keys",
        "account ids",
        "raw ledger",
        "exact private balances",
        "exact open positions",
        "manual portfolio positions"
      ]
    }
  };
  report.performance.score = scorePublicReport(report);
  return report;
}

export function scorePublicReport(report) {
  const performance = report.performance || {};
  const activity = report.activity || {};
  const realized = Number(performance.realizedReturnPct || 0);
  const riskPenalty = Number(performance.reservedRiskPctOfBankroll || 0) * 0.1;
  const blockerPenalty = Number(activity.blockers || 0) * 0.25;
  const explorationBonus = Math.min(Number(activity.opens || 0) * 0.1, 0.5);
  return Number((realized - riskPenalty - blockerPenalty + explorationBonus).toFixed(4));
}

async function updateLabLeaderboard(period) {
  const rows = [];
  await fs.mkdir(labPaths.participants, { recursive: true });
  const participants = await fs.readdir(labPaths.participants).catch(() => []);
  for (const participant of participants) {
    const reportPath = path.join(labPaths.participants, participant, "reports", `${period}.json`);
    try {
      const report = await readJson(reportPath);
      rows.push({
        participantId: report.participantId,
        period: report.period,
        score: report.performance?.score || 0,
        realizedReturnPct: report.performance?.realizedReturnPct || 0,
        reservedRiskPctOfBankroll: report.performance?.reservedRiskPctOfBankroll || 0,
        tradeEvents: report.activity?.tradeEvents || 0,
        noTradeDecisions: report.activity?.noTradeDecisions || 0
      });
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  rows.sort((a, b) => Number(b.score) - Number(a.score));
  const leaderboard = {
    schemaVersion: 1,
    generatedAt: nowIso(),
    period,
    ranking: rows.map((row, index) => ({ rank: index + 1, ...row }))
  };
  await writeJson(path.join(labPaths.leaderboard, `${period}.json`), leaderboard);
  await writeJson(path.join(labPaths.leaderboard, "latest.json"), leaderboard);
  return leaderboard;
}

export async function recordDecision({ decision, reason, action = "none", symbol = null, source = "daily-automation" }) {
  if (!decision) throw new Error("decision is required");
  if (!reason) throw new Error("reason is required");
  return appendJournal({
    type: "decision_recorded",
    source,
    decision,
    action,
    symbol,
    reason
  });
}

export function automationDefinitions(options = {}) {
  const cliPath = options.cliPath || CLI_PATH;
  const cwd = options.cwd || os.homedir();
  const config = options.config || defaultConfig();
  const [dailyHour, dailyMinute] = splitTime(config.automation?.dailyDefaultTime || "16:45");
  const [weeklyHour, weeklyMinute] = splitTime((config.automation?.weeklyReviewTime || "Sunday 19:30").split(/\s+/).at(-1));
  const common = {
    version: 1,
    kind: "cron",
    status: "ACTIVE",
    model: "gpt-5.5",
    reasoning_effort: "xhigh",
    execution_environment: "local",
    cwds: [cwd]
  };
  const dailyPrompt = [
    "Run the eToro Autotrader daily execution flow.",
    `Use the local plugin CLI at ${cliPath}.`,
    "First run `daily --live` and inspect generated context, ledger, blockers, sources, open bot positions, pending orders, and the active `strategy` object.",
    "The weekly review is the strategy owner; treat `strategy.json` and the strategy object from `daily --live` as binding until weekly review replaces it.",
    "Current default posture is aggressive: aim to find and execute valid trades when risk budget allows. No-trade is acceptable only for explicit blockers, market/API unavailability, exhausted risk budget, invalid stop-loss/risk-reward, or no liquid setup expressible through the risk governor.",
    "If you trade, execute only through CLI `open-amount` or `close` so the risk governor enforces bot ownership, required StopLossRate, and the bot risk budget. Never place trades outside the CLI.",
    "If you skip trading, record the reason with `journal-decision --decision no_trade --reason ...`.",
    "Report only executed trades or blockers. Do not reveal private API keys."
  ].join(" ");
  const weeklyPrompt = [
    "Run the eToro Autotrader weekly review.",
    `Use the local plugin CLI at ${cliPath}.`,
    "Run `weekly-review`, inspect ledger, journal, source usefulness, skipped/no-trade decisions, blockers, open bot positions, pending proposals, and the active strategy.",
    "Do not place trades during weekly review.",
    "Act as the autonomous strategy owner: make binding decisions for risk posture, trade-frequency targets, source changes, schedule changes, and playbook changes. Persist those decisions to strategy state with the CLI instead of only proposing them.",
    "After finalizing strategy, export a sanitized public strategy-lab report with `export-public-report --participant <id>` when a participant id is configured or inferable.",
    "Free no-login public sources may be activated automatically; signup, paid, key-based, or personal-data sources require user confirmation before activation.",
    "Produce a concise review with performance, decision-quality notes, source changes, and the strategy now in force for the next daily runs."
  ].join(" ");
  return {
    daily: {
      ...common,
      id: automationIds.daily,
      name: "eToro Autotrader Daily",
      prompt: dailyPrompt,
      rrule: `RRULE:FREQ=WEEKLY;BYHOUR=${dailyHour};BYMINUTE=${dailyMinute};BYDAY=SU,MO,TU,WE,TH,FR,SA`
    },
    weekly: {
      ...common,
      id: automationIds.weekly,
      name: "eToro Autotrader Weekly Review",
      prompt: weeklyPrompt,
      rrule: `RRULE:FREQ=WEEKLY;BYHOUR=${weeklyHour};BYMINUTE=${weeklyMinute};BYDAY=SU`
    }
  };
}

export async function syncAutomationFiles(options = {}) {
  const codexHome = options.codexHome || CODEX_HOME;
  const automationDir = path.join(codexHome, "automations");
  const definitions = automationDefinitions(options);
  const results = [];
  for (const key of ["daily", "weekly"]) {
    const definition = definitions[key];
    const dir = path.join(automationDir, definition.id);
    const file = path.join(dir, "automation.toml");
    const existing = await readTextIfExists(file);
    const createdAt = existing ? extractNumber(existing, "created_at") : Date.now();
    const content = renderAutomationToml(definition, {
      created_at: createdAt,
      updated_at: Date.now()
    });
    if (!options.dryRun) {
      await fs.mkdir(dir, { recursive: true });
      await fs.writeFile(file, content);
    }
    results.push({ id: definition.id, file, written: !options.dryRun });
  }
  if (!options.dryRun) {
    await appendJournal({ type: "automations_synced", automationIds: results.map((item) => item.id) });
  }
  return results;
}

function renderAutomationToml(definition, timestamps) {
  return [
    "version = 1",
    `id = ${tomlQuote(definition.id)}`,
    `kind = ${tomlQuote(definition.kind)}`,
    `name = ${tomlQuote(definition.name)}`,
    `prompt = ${tomlQuote(definition.prompt)}`,
    `status = ${tomlQuote(definition.status)}`,
    `rrule = ${tomlQuote(definition.rrule)}`,
    `model = ${tomlQuote(definition.model)}`,
    `reasoning_effort = ${tomlQuote(definition.reasoning_effort)}`,
    `execution_environment = ${tomlQuote(definition.execution_environment)}`,
    `cwds = [${definition.cwds.map(tomlQuote).join(", ")}]`,
    `created_at = ${timestamps.created_at}`,
    `updated_at = ${timestamps.updated_at}`,
    ""
  ].join("\n");
}

function splitTime(value) {
  const match = String(value || "").match(/(\d{1,2}):(\d{2})/);
  if (!match) return [16, 45];
  return [Number(match[1]), Number(match[2])];
}

function tomlQuote(value) {
  return JSON.stringify(String(value));
}

async function readTextIfExists(file) {
  try {
    return await fs.readFile(file, "utf8");
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function readJournalEvents() {
  const text = await fs.readFile(paths.journal, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

function sanitizeParticipantId(value) {
  const id = String(value || "local-agent")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (!id) return "local-agent";
  if (id.length > 64) return id.slice(0, 64).replace(/[-_.]+$/g, "");
  return id;
}

function currentIsoWeek() {
  return isoWeekFromDate(new Date());
}

function isoWeekFromDate(date) {
  const utc = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((utc - yearStart) / 86400000) + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function percent(part, whole) {
  if (!Number.isFinite(part) || !Number.isFinite(whole) || whole <= 0) return 0;
  return Number(((part / whole) * 100).toFixed(4));
}

function extractNumber(text, key) {
  const match = text.match(new RegExp(`^${key}\\s*=\\s*(\\d+)`, "m"));
  return match ? Number(match[1]) : Date.now();
}

export function summarizePnl(pnl) {
  const portfolio = pnl.clientPortfolio || {};
  return {
    openPositions: (portfolio.positions || []).length,
    pendingOpenOrders: (portfolio.ordersForOpen || []).length,
    pendingCloseOrders: (portfolio.ordersForClose || portfolio.orders || []).length,
    credit: portfolio.credit,
    unrealizedPnL: portfolio.unrealizedPnL
  };
}

export function redactError(error) {
  return {
    message: String(error.message || error),
    status: error.status || null,
    body: error.body ? sanitizeObject(error.body) : null
  };
}

function sanitizeObject(value) {
  if (Array.isArray(value)) return value.map(sanitizeObject);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [
        key,
        /key|token|secret|auth/i.test(key) ? "[redacted]" : sanitizeObject(item)
      ])
    );
  }
  return value;
}

function countBy(items, key) {
  return items.reduce((acc, item) => {
    const value = item[key] || "unknown";
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
}

function roundMoney(value) {
  return Number(Number(value).toFixed(2));
}
