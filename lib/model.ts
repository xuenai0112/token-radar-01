// The token radar's model: one sealed snapshot in, one ranked board out.
//
// The implied value of a pre-token protocol is fitted from the snapshot's own market, never from a
// hand-kept list of names. The snapshot's live-token protocols (the ones that already trade) carry
// both a TVL and a market cap, so the market's own pricing of a protocol can be read off them. A
// log-log fit over the live set,
//
//   log(mcap) = a + b * log(TVL) + category offset,
//
// prices a protocol the way the market prices the ones that already launched: the slope b (about
// 0.5 on this snapshot) says value grows slower than TVL, and each category's offset is the median
// log residual of its live protocols, shrunk toward zero by sample size,
// offset = n * med / (n + K), K = 4; a category with fewer than 3 live samples takes no offset.
// Two stated adjustments then adapt the fitted base value to a protocol still waiting to launch:
//
//   growthMult         = 1 + clamp(change_7d, -60, 120) / 100 * 0.5   (unreported growth: 0)
//   maturityMult       = 0.6 + 0.4 * min(age_days, 1095) / 1095       (unknown age: 365 days)
//   implied_value_usd  = round(base * growthMult * maturityMult), at least 1
//
// The fit is checked, not asserted: two held-out tests split the live set two different ways (by
// slug order, and by TVL rank), refit on one half and predict the other half's market caps. The
// dashboard's model card prints both tests' median errors, so a reader can see how far a fitted
// value typically lands from the market's own answer: on this snapshot the typical miss is a few
// times, which is why the board is a ranking with stated factors, not a price list.
//
// Coverage is the whole snapshot, accounted for in the dashboard data: every one of the protocols
// is either ranked here (it records no token and is not a wrapped, staked, bridged, versioned or
// exchange product of one that trades), set aside as live (its token already trades, so the market
// states its value), or set aside with the reason it is not a launch candidate.
//
// The farm economics on each row are stated, not hidden: a launch is assumed to place 5% of the
// implied value with the community and 20,000 farmers are assumed to share it, so a row's expected
// gross is implied * 0.05 / 20000; the plan's gas and hours come from the plan itself, and the
// verdict divides one by the other. Change the assumptions in one place: FARM_ECON below.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label: the dashboard names it and the board's rows carry its factors. */
export const MODEL_VERSION = 'radar-2';

/** Shrinkage strength for category offsets: a category's own median counts n, the prior counts K. */
export const SHRINK_K = 4;
/** A category needs at least this many live samples before its own median is used at all. */
export const MIN_CATEGORY_SAMPLES = 3;
/** The growth factor's shape: clamp the 7-day change, then weight it. */
export const GROWTH_WEIGHT = 0.5;
export const GROWTH_FLOOR = -60;
export const GROWTH_CAP = 120;
/** The maturity factor's shape: a floor plus a range earned over three years without a token. */
export const MATURITY_FLOOR = 0.6;
export const MATURITY_RANGE = 0.4;
export const MATURITY_DAYS = 1095;
export const UNKNOWN_AGE_DAYS = 365;

/** The farm-economics assumptions, stated on the dashboard's model card. */
export const FARM_ECON = {
  community_share: 0.05,
  farmers: 20_000,
  verdicts: [
    { min_usd_per_hour: 50, label: 'Farm first' },
    { min_usd_per_hour: 10, label: 'Worth farming' },
    { min_usd_per_hour: 2, label: 'Slow farm' },
    { min_usd_per_hour: 0, label: 'Watch only' },
  ] as { min_usd_per_hour: number; label: string }[],
  /**
   * Gas for one on-chain transaction, priced on the protocol's first chain. Real fees differ by
   * one to two orders of magnitude between chains, so one flat gas number would misprice every
   * plan; these are planning rates, stated here and on the dashboard, not live quotes.
   */
  gas_per_tx_usd: {
    Ethereum: 4.5,
    Tron: 1.2,
    Bitcoin: 1.5,
    Binance: 0.25,
    Solana: 0.05,
    l2_default: 0.1,
    other_default: 0.3,
  },
};

/** How many live-token protocols the dashboard's Live view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** A row's costed farm verdict: the plan's money and time, and what they buy. */
export interface FarmVerdict {
  label: string;
  capital_usd: number;
  gas_usd: number;
  hours: number;
  expected_gross_usd: number;
  expected_net_usd: number;
  usd_per_hour: number;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    multiple: number;
    multiple_source: string;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm: FarmVerdict;
  farm_steps: string[];
}

/** The dashboard's compact view of one board row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  listed_at: string | null;
  age_days: number | null;
  implied_value_usd: number;
  multiple: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  verdict: string;
  usd_per_hour: number;
  expected_net_usd: number;
  farm_steps: string[];
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** One held-out test's result: refit on one half of the live set, predict the other half. */
export interface HeldOutResult {
  name: string;
  train_size: number;
  test_size: number;
  median_abs_log_error: number;
  median_error_pct: number;
  within_2x_pct: number;
}

/** The fitted model, as the dashboard's model card states it. */
export interface ModelCard {
  version: string;
  train_size: number;
  intercept_a: number;
  slope_b: number;
  categories_fitted: number;
  held_out: HeldOutResult[];
  community_share: number;
  farmers: number;
  gas_per_tx_usd: typeof FARM_ECON.gas_per_tx_usd;
}

/** How the whole snapshot is accounted for: ranked, live, or set aside with a reason. */
export interface Coverage {
  protocols: number;
  ranked: number;
  live: number;
  set_aside: number;
  reasons: { reason: string; count: number }[];
}

/** Everything the dashboard needs: the board, the live set, the model and the coverage. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  model_card: ModelCard;
  coverage: Coverage;
  watchlist_size: number;
  watchlist: string[];
  board_size: number;
  live_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  /** The fitting set as [name, log10 TVL, log10 market cap] triples, so the dashboard can draw the fit it claims. */
  fit_points: [string, number, number][];
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const round3 = (n: number): number => Math.round(n * 1e3) / 1e3;
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
/** Categories that are products of a token that already trades, per the watchlist's own rule. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** Exchange names a product may begin with, per the watchlist's own rule. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];

/**
 * Why a pre-token protocol is not a launch candidate, or null when it is one: the watchlist's own
 * exclusions, applied at any size, so the radar's set is the watchlist's rule without its floor.
 */
export function setAsideReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return `a ${p.category} product of a token that already trades`;
  if (VERSIONED.test(p.name)) return 'a versioned pool of another protocol';
  if (/\b(wrapped|staked|staking)\b/i.test(p.name)) return 'a wrapped or staked product of a token that already trades';
  if (EXCHANGE_PREFIXES.some((e) => p.name === e || p.name.startsWith(`${e} `))) return 'an exchange product';
  return null;
}

/** The median of a non-empty list. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** A fitted log-log model: a global intercept and slope, and one offset per category that earned its own. */
export interface FittedModel {
  a: number;
  b: number;
  offsets: Map<string, number>;
  trainSize: number;
}

/**
 * Fit the log-log model on a training set of live protocols (each with a market cap and a TVL):
 * least squares for log(mcap) on log(TVL), then each category's median log residual, shrunk.
 */
export function fitModel(train: SnapshotProtocol[]): FittedModel {
  const usable = train.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  if (usable.length === 0) return { a: 6.965, b: 0.522, offsets: new Map(), trainSize: 0 };
  const xs = usable.map((p) => Math.log(p.tvl_usd));
  const ys = usable.map((p) => Math.log(p.mcap_usd!));
  const mx = xs.reduce((s, v) => s + v, 0) / xs.length;
  const my = ys.reduce((s, v) => s + v, 0) / ys.length;
  let num = 0;
  let den = 0;
  for (let i = 0; i < xs.length; i++) {
    num += (xs[i]! - mx) * (ys[i]! - my);
    den += (xs[i]! - mx) ** 2;
  }
  const b = den > 0 ? num / den : 1;
  const a = my - b * mx;
  const groups = new Map<string, number[]>();
  usable.forEach((p, i) => {
    const key = p.category ?? '(none)';
    const list = groups.get(key) ?? [];
    list.push(ys[i]! - (a + b * xs[i]!));
    groups.set(key, list);
  });
  const offsets = new Map<string, number>();
  for (const [category, residuals] of groups) {
    if (residuals.length < MIN_CATEGORY_SAMPLES) continue;
    offsets.set(category, (residuals.length * median(residuals)) / (residuals.length + SHRINK_K));
  }
  return { a, b, offsets, trainSize: usable.length };
}

/** The category offset one protocol is priced with, and where it came from. */
function offsetFor(fit: FittedModel, p: SnapshotProtocol): { offset: number; source: string } {
  if (p.category !== null && fit.offsets.has(p.category)) {
    return { offset: fit.offsets.get(p.category)!, source: `the ${p.category} category's fitted offset` };
  }
  return { offset: 0, source: 'no category offset (too few live samples)' };
}

/** The growth and maturity factors of one protocol, and its age. */
function factors(p: SnapshotProtocol, asOf: string): { growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, p.listed_at);
  const growthPct = Math.min(GROWTH_CAP, Math.max(GROWTH_FLOOR, finite(p.change_7d, 0)));
  const growthMult = 1 + (growthPct / 100) * GROWTH_WEIGHT;
  const ageForModel = age ?? UNKNOWN_AGE_DAYS;
  const maturityMult = MATURITY_FLOOR + (Math.min(Math.max(ageForModel, 0), MATURITY_DAYS) / MATURITY_DAYS) * MATURITY_RANGE;
  return { growthPct, growthMult, maturityMult, age };
}

/** The implied value of one protocol under a fit, with every factor that produced it. */
export function impliedValue(fit: FittedModel, p: SnapshotProtocol, asOf: string): { implied: number; multiple: number; source: string; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const { offset, source } = offsetFor(fit, p);
  const f = factors(p, asOf);
  const base = Math.exp(fit.a + fit.b * Math.log(Math.max(1, p.tvl_usd)) + offset);
  const implied = Math.max(1, Math.round(base * f.growthMult * f.maturityMult));
  return { implied, multiple: base / Math.max(1, p.tvl_usd), source, ...f };
}

/**
 * One held-out test: fit on `train`, predict `test`'s market caps from TVL alone, and measure the
 * log error. Deterministic: the splits are fixed orders of the snapshot, never a random draw.
 */
function heldOut(name: string, train: SnapshotProtocol[], test: SnapshotProtocol[], asOf: string): HeldOutResult {
  const fit = fitModel(train);
  const errors: number[] = [];
  let within = 0;
  for (const p of test) {
    if (p.mcap_usd === null || p.mcap_usd <= 0 || p.tvl_usd <= 0) continue;
    const { implied } = impliedValue(fit, p, asOf);
    const err = Math.abs(Math.log(implied / p.mcap_usd));
    errors.push(err);
    if (err <= Math.log(2)) within++;
  }
  const med = errors.length > 0 ? median(errors) : 0;
  return {
    name,
    train_size: fit.trainSize,
    test_size: errors.length,
    median_abs_log_error: round4(med),
    median_error_pct: Math.round((Math.exp(med) - 1) * 1000) / 10,
    within_2x_pct: errors.length > 0 ? Math.round((within / errors.length) * 1000) / 10 : 0,
  };
}

/** The two held-out tests over the snapshot's live set, split by slug order and by TVL rank. */
export function validateModel(snapshot: Snapshot): HeldOutResult[] {
  const live = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const bySlug = [...live].sort((a, b) => (a.slug < b.slug ? -1 : 1));
  const byTvl = [...live].sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1));
  const even = (arr: SnapshotProtocol[]) => arr.filter((_, i) => i % 2 === 0);
  const odd = (arr: SnapshotProtocol[]) => arr.filter((_, i) => i % 2 === 1);
  return [
    heldOut('Held-out A (slug split)', even(bySlug), odd(bySlug), snapshot.as_of),
    heldOut('Held-out B (TVL split)', even(byTvl), odd(byTvl), snapshot.as_of),
  ];
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** Gas for one transaction on a chain, from the stated planning rates in FARM_ECON. */
function gasPerTx(chain: string): number {
  const g = FARM_ECON.gas_per_tx_usd;
  if (chain === 'Ethereum') return g.Ethereum;
  if (chain === 'Tron') return g.Tron;
  if (chain === 'Bitcoin') return g.Bitcoin;
  if (chain === 'Binance') return g.Binance;
  if (chain === 'Solana') return g.Solana;
  if (['Base', 'Arbitrum', 'Polygon', 'Avalanche', 'Mantle', 'zkSync Era', 'World Chain', 'Ink', 'Starknet', 'Berachain', 'Plume Mainnet', 'Morph', 'Fluent', 'Linea'].includes(chain)) return g.l2_default;
  return g.other_default;
}

/** The wallet a farmer would actually use on a chain. */
function walletFor(chain: string): string {
  if (chain === 'Solana') return 'a fresh Solana wallet (Phantom or Backpack)';
  if (chain === 'Tron') return 'a fresh Tron wallet (TronLink)';
  if (chain === 'Bitcoin') return 'a fresh Bitcoin wallet';
  if (chain === 'Aptos') return 'a fresh Aptos wallet (Petra)';
  if (chain === 'Sui') return 'a fresh Sui wallet';
  if (chain === 'Stellar') return 'a fresh Stellar wallet (Lobstr)';
  return 'a fresh EVM wallet';
}

/** The block explorer where a claim contract can be checked, for the chains that have a named one. */
function explorerFor(chain: string): string {
  const map: Record<string, string> = {
    Ethereum: 'etherscan.io', Base: 'basescan.org', Arbitrum: 'arbiscan.io', Polygon: 'polygonscan.com',
    Binance: 'bscscan.com', Avalanche: 'snowtrace.io', Solana: 'solscan.io', Tron: 'tronscan.org',
    Mantle: 'mantlescan.xyz', 'zkSync Era': 'era.zksync.network', Starknet: 'starkscan.co',
  };
  return map[chain] ?? "the chain's block explorer";
}

/** The weekly qualifying action, written for the protocol's own category, with the minutes it takes. */
function weeklyFor(p: SnapshotProtocol): { text: string; minutes: number } {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return { text: `Each week, adjust the ${name} position once: supply another $10 of USDC, or repay part of the borrow, so the position shows continuing use.`, minutes: 10 };
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return { text: `Each week, claim the fees the ${name} pool earned and re-deposit them into the same pool, so the position compounds instead of sitting idle.`, minutes: 15 };
  if (c.includes('bridge')) return { text: `Each week, bridge $10 back through ${name} in the other direction, so both directions of the route show real use.`, minutes: 10 };
  if (c.includes('staking') || c.includes('restak')) return { text: `Each week, claim the staking rewards ${name} paid out and restake them, so the staked balance keeps growing.`, minutes: 5 };
  if (c.includes('perpetual') || c.includes('derivative')) return { text: `Each week, open and close one small hedged trade on ${name}, so the account shows trading activity, not just a deposit.`, minutes: 10 };
  if (c.includes('prediction')) return { text: `Each week, place one small position in a live ${name} market, so the account settles real outcomes over time.`, minutes: 5 };
  if (c.includes('curator') || c.includes('allocator')) return { text: `Each week, check the ${name} vault's allocation and top the deposit up by $10, or move $10 to its second vault, so the account is active in more than one snapshot.`, minutes: 10 };
  if (c.includes('stable')) return { text: `Each week, mint or redeem $10 of the stable asset through ${name}, alternating direction, so both sides of the peg show use.`, minutes: 5 };
  if (c.includes('rwa')) return { text: `Each week, top up the ${name} yield position by $10, or redeem $10 of it, so the holding period shows continuing activity.`, minutes: 5 };
  if (c.includes('insurance')) return { text: `Each week, extend the ${name} cover by a small amount or renew it before it lapses, so the policy stays live across snapshots.`, minutes: 5 };
  return { text: `Each week, make one small deposit or withdrawal of $10 in ${name}, so the account shows continuing use rather than one visit.`, minutes: 10 };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/**
 * A protocol's farm plan and its costed verdict: six steps, each an action with a cost and a time,
 * the last one the verdict itself — what the plan is expected to return per hour of the farmer's
 * time under the stated assumptions, and whether that is worth doing.
 */
export function farmPlan(p: SnapshotProtocol, age: number | null, implied: number): { steps: FarmStep[]; verdict: FarmVerdict } {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const weeks = Math.max(1, Math.ceil(hold / 7));
  const perTx = gasPerTx(chain);
  const weekly = weeklyFor(p);
  // On-chain transactions the plan makes: the setup deposit, one action a week, and the closing claim and withdrawal.
  const txCount = weeks + 3;
  const gas = round2(perTx * txCount);
  const hours = round2((15 + weeks * weekly.minutes + 10) / 60);
  const gross = Math.round((implied * FARM_ECON.community_share) / FARM_ECON.farmers);
  const net = round2(gross - gas);
  // The verdict prices the farmer's time on the NET return, gas already paid: a plan whose gas
  // eats its whole expected share is watch-only, however large the gross looks.
  const perHour = round2(net / hours);
  const label = net <= 0 ? 'Watch only' : (FARM_ECON.verdicts.find((v) => perHour >= v.min_usd_per_hour)?.label ?? 'Watch only');
  const verdict: FarmVerdict = { label, capital_usd: capital, gas_usd: gas, hours, expected_gross_usd: gross, expected_net_usd: net, usd_per_hour: perHour };
  const steps: FarmStep[] = [
    {
      text: `Set up ${walletFor(chain)} that holds only the funds you plan to farm on ${chain}, and keep its seed phrase offline.`,
      cost: `about $${perTx} of gas for the first transaction on ${chain}`,
      time: '5 minutes',
    },
    {
      text: actionFor(p, capital, chain),
      cost: `$${capital} of capital and about $${perTx} of gas on ${chain}`,
      time: '15 minutes to set up',
    },
    {
      text: weekly.text,
      cost: `about $${perTx} of gas a week on ${chain}`,
      time: `${weekly.minutes} minutes a week`,
    },
    {
      text: `Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`,
      cost: `the $${capital} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page, check the claim contract on ${explorerFor(chain)}, and claim only from the link the protocol itself publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: net > 0
        ? `Verdict: ${label}. Under the stated assumptions (5% of the implied value to the community, 20,000 farmers, gas priced per transaction on ${chain}) this plan's expected gross is $${gross}; after about $${gas} of gas across ${txCount} transactions the expected net is $${net} for ${hours} hours of your time, about $${perHour} an hour net of gas. The $${capital} of capital stays yours and is not a cost.`
        : `Verdict: ${label}. Under the stated assumptions (5% of the implied value to the community, 20,000 farmers, gas priced per transaction on ${chain}) this plan's expected gross is $${gross}, which does not cover the roughly $${gas} of gas its ${txCount} transactions cost on ${chain} — the expected net is $${net}. Watch it; farm it only if you expect the terms to improve.`,
      cost: `about $${gas} of gas in all`,
      time: `${hours} hours in all`,
    },
  ];
  return { steps, verdict };
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, fit: FittedModel): BoardRow[] {
  const chosen = snapshot.protocols.filter((p) => isPreToken(p) && setAsideReason(p) === null);
  const scored = chosen.map((p) => {
    const v = impliedValue(fit, p, snapshot.as_of);
    return { p, ...v };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const { steps, verdict } = farmPlan(s.p, s.age, s.implied);
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token' as const,
      age_days: s.age,
      implied_value_usd: s.implied,
      model: {
        multiple: round4(s.multiple),
        multiple_source: s.source,
        growth_pct: s.growthPct,
        growth_multiplier: round4(s.growthMult),
        maturity_multiplier: round4(s.maturityMult),
        age_days: s.age,
      },
      farm: verdict,
      farm_steps: steps.map(stepText),
    };
  });
}

/** The live-token protocols, by market cap, for the dashboard's Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** How the whole snapshot is accounted for. */
export function coverageOf(snapshot: Snapshot, boardSize: number): Coverage {
  const reasons = new Map<string, number>();
  let setAside = 0;
  for (const p of snapshot.protocols) {
    if (!isPreToken(p)) continue;
    const reason = setAsideReason(p);
    if (reason !== null) {
      setAside++;
      reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
    }
  }
  return {
    protocols: snapshot.protocols.length,
    ranked: boardSize,
    live: snapshot.protocols.filter((p) => !isPreToken(p)).length,
    set_aside: setAside,
    reasons: [...reasons.entries()]
      .map(([reason, count]) => ({ reason, count }))
      .sort((a, b) => b.count - a.count || (a.reason < b.reason ? -1 : 1)),
  };
}

/** A board row's compact form for data.js. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    listed_at: row.listed_at,
    age_days: row.age_days,
    implied_value_usd: row.implied_value_usd,
    multiple: row.model.multiple,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    verdict: row.farm.label,
    usd_per_hour: row.farm.usd_per_hour,
    expected_net_usd: row.farm.expected_net_usd,
    farm_steps: row.farm_steps,
  };
}

/** Everything the dashboard renders, from the snapshot: fit, validate, rank, account. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const live = snapshot.protocols.filter((p) => !isPreToken(p));
  const fit = fitModel(live);
  const board = buildBoard(snapshot, fit);
  const card: ModelCard = {
    version: MODEL_VERSION,
    train_size: fit.trainSize,
    intercept_a: round4(fit.a),
    slope_b: round4(fit.b),
    categories_fitted: fit.offsets.size,
    held_out: validateModel(snapshot),
    community_share: FARM_ECON.community_share,
    farmers: FARM_ECON.farmers,
    gas_per_tx_usd: FARM_ECON.gas_per_tx_usd,
  };
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    model_card: card,
    coverage: coverageOf(snapshot, board.length),
    watchlist_size: snapshot.watchlist.length,
    watchlist: snapshot.watchlist,
    board_size: board.length,
    live_size: live.length,
    rows: board.map(radarRow),
    live: liveRows(snapshot),
    fit_points: live
      .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
      .map((p) => [p.name, round3(Math.log10(p.tvl_usd)), round3(Math.log10(p.mcap_usd!))] as [string, number, number]),
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  if (board.length < 100) return `the board holds ${board.length} rows, under the gate's 100`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
