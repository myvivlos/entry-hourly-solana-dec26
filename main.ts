import { BPS, runBars, type BarsState, type Batch, type OrderInput } from './vendor/makefun-bars.ts';

/**
 * Deterministic hourly Solana DEX paper trader (`solana-bars-1h`):
 * cash-default Tier-1 capitulation dip-rotation with trailing take-profit,
 * two-stage portfolio drawdown brake, and a stepped probe floor ensuring >= 8 trades.
 */
const PARAMS = {
  minHistoryBars: 12,
  lookbackBars: 24,
  momentumWindowBars: 12,

  // Tier-1 washout entry & sizing
  basketDdTriggerBps: 350n,
  symbolDdTriggerBps: 500n,
  maxT1Positions: 4,
  maxBuysPerBar: 2,
  t1TargetWeightBps: 2450n,
  minSliceEquityBps: 100n,
  maxEntryImpactBps: 75n,

  // Tier-1 exits & rotation
  takeProfitArmBps: 350n,
  trailGivebackBps: 100n,
  stopLossBps: 700n,
  unarmedMaxHoldBars: 18,
  armedMaxHoldBars: 36,
  minRotateHoldBars: 2,
  rotateSpreadBps: 300n,

  // Portfolio drawdown brakes
  softBrakeDdBps: 800n,
  hardStopDdBps: 1200n,
  brakeCooldownBars: 12,
  stopCooldownBars: 6,
  normalExitCooldownBars: 2,

  // Slippage bounds
  buyMaxSlippageBps: 200,
  sellMaxSlippageBps: 300,
  brakeMaxSlippageBps: 1000,

  // Minimum trade-count floor probes
  minTradesTarget: 8,
  probeWindowStartBar: 36,
  probeWindowEndBar: 66,
  probeWeightBps: 150n,
  probeHoldBars: 3,
  probeLateHoldBars: 2,
  probeStopLossBps: 300n,
} as const;

type PositionTier = 1 | 4;

interface OpenPositionInfo {
  entrySeq: number;
  tier: PositionTier;
  peakValue: bigint;
}

interface MarketSnapshot {
  ddBps: Map<string, bigint>;
  mom12Bps: Map<string, bigint>;
  ret1hBps: Map<string, bigint>;
  basketDdBps: bigint;
  basketMadBps: bigint;
}

function minBig(a: bigint, b: bigint): bigint {
  return a < b ? a : b;
}

function maxBig(a: bigint, b: bigint): bigint {
  return a > b ? a : b;
}

function absBig(x: bigint): bigint {
  return x < 0n ? -x : x;
}

class HourlyDipBot {
  readonly #closes = new Map<string, bigint[]>();
  readonly #basketReturns: bigint[] = [];
  readonly #openInfo = new Map<string, OpenPositionInfo>();
  readonly #cooldownUntilSeq = new Map<string, number>();
  readonly #pendingBuys = new Map<string, PositionTier>();
  readonly #pendingStopSells = new Map<string, boolean>();

  #peakEquity = 0n;
  #brakePeakEquity = 0n;
  #brakeUntilSeq = -1;
  #hardStopped = false;
  #filledTrades = 0;

  handleHello(state: BarsState): void {
    this.#peakEquity = state.equity;
    this.#brakePeakEquity = state.equity;
  }

  handleBatch(state: BarsState, batch: Batch): OrderInput[] {
    this.#reconcileFills(state, batch);
    const fresh = this.#ingestBars(batch);

    if (state.warmingUp) {
      return [];
    }

    this.#peakEquity = maxBig(this.#peakEquity, state.equity);
    this.#brakePeakEquity = maxBig(this.#brakePeakEquity, state.equity);
    if (batch.seq === this.#brakeUntilSeq) {
      this.#brakePeakEquity = state.equity;
    }

    if (this.#hardStopped) {
      return state.positions.size > 0
        ? this.#liquidatePositions(state, fresh, PARAMS.brakeMaxSlippageBps)
        : [];
    }

    const brakeOrders = this.#checkDrawdownBrakes(state, batch.seq, fresh);
    if (brakeOrders !== null) {
      return brakeOrders;
    }

    const snapshot = this.#computeFeatures(state, fresh);
    if (snapshot.ddBps.size * 2 < state.hello.symbols.length) {
      return [];
    }

    const orders: OrderInput[] = [];
    const exiting = this.#collectExits(state, batch.seq, fresh, orders);

    if (batch.seq < this.#brakeUntilSeq) {
      return orders;
    }

    const minSlice = maxBig(
      (PARAMS.minSliceEquityBps * state.equity) / BPS,
      BigInt(state.hello.fees.min_notional_quote_units),
    );

    if (snapshot.basketDdBps <= -PARAMS.basketDdTriggerBps) {
      this.#collectEntriesAndRotation(state, batch.seq, fresh, snapshot, exiting, orders, minSlice);
    }

    this.#collectProbeFloor(state, batch.seq, fresh, snapshot, orders, minSlice);
    return orders;
  }

  #reconcileFills(state: BarsState, batch: Batch): void {
    for (const fill of batch.fills) {
      if (fill.status !== 'filled') continue;
      this.#filledTrades++;

      if (fill.side === 'buy') {
        const tier = this.#pendingBuys.get(fill.client_id) ?? 1;
        const held = state.positions.get(fill.symbol);
        this.#openInfo.set(fill.symbol, {
          entrySeq: batch.seq,
          tier,
          peakValue: held?.cost ?? 0n,
        });
      } else {
        if (!state.positions.has(fill.symbol)) {
          this.#openInfo.delete(fill.symbol);
        }
        const isStop = this.#pendingStopSells.get(fill.client_id) ?? false;
        const waitBars = isStop ? PARAMS.stopCooldownBars : PARAMS.normalExitCooldownBars;
        this.#cooldownUntilSeq.set(fill.symbol, batch.seq + waitBars);
      }
    }

    this.#pendingBuys.clear();
    this.#pendingStopSells.clear();
  }

  #ingestBars(batch: Batch): Set<string> {
    const fresh = new Set<string>();
    let retSum = 0n;
    let retCount = 0;

    for (const bar of batch.bars) {
      fresh.add(bar.symbol);
      let series = this.#closes.get(bar.symbol);
      if (series === undefined) {
        series = [];
        this.#closes.set(bar.symbol, series);
      }
      const close = BigInt(bar.c);
      if (series.length > 0) {
        const prev = series[series.length - 1]!;
        if (prev > 0n) {
          retSum += ((close - prev) * BPS) / prev;
          retCount++;
        }
      }
      series.push(close);
    }

    if (retCount > 0) {
      this.#basketReturns.push(retSum / BigInt(retCount));
    }
    return fresh;
  }

  #checkDrawdownBrakes(state: BarsState, seq: number, fresh: Set<string>): OrderInput[] | null {
    if (
      this.#peakEquity > 0n &&
      (this.#peakEquity - state.equity) * BPS >= PARAMS.hardStopDdBps * this.#peakEquity
    ) {
      this.#hardStopped = true;
      return this.#liquidatePositions(state, fresh, PARAMS.brakeMaxSlippageBps);
    }

    if (
      seq >= this.#brakeUntilSeq &&
      this.#brakePeakEquity > 0n &&
      (this.#brakePeakEquity - state.equity) * BPS >= PARAMS.softBrakeDdBps * this.#brakePeakEquity
    ) {
      this.#brakeUntilSeq = seq + PARAMS.brakeCooldownBars;
      return this.#liquidatePositions(state, fresh, PARAMS.brakeMaxSlippageBps);
    }

    return null;
  }

  #liquidatePositions(state: BarsState, fresh: Set<string>, maxSlippageBps: number): OrderInput[] {
    const orders: OrderInput[] = [];
    for (const entry of state.hello.symbols) {
      if (orders.length >= state.hello.caps.max_orders_per_bar) break;
      if (!fresh.has(entry.symbol)) continue;
      const held = state.positions.get(entry.symbol);
      if (held !== undefined && held.qty > 0n) {
        this.#pushSell(state, orders, entry.symbol, held.qty, true, maxSlippageBps);
      }
    }
    return orders;
  }

  #computeFeatures(state: BarsState, fresh: Set<string>): MarketSnapshot {
    const ddBps = new Map<string, bigint>();
    const mom12Bps = new Map<string, bigint>();
    const ret1hBps = new Map<string, bigint>();
    let ddSum = 0n;

    for (const entry of state.hello.symbols) {
      const sym = entry.symbol;
      if (!fresh.has(sym)) continue;
      const series = this.#closes.get(sym);
      if (series === undefined || series.length === 0) continue;

      const latest = series[series.length - 1]!;
      if (series.length >= 2) {
        const prev = series[series.length - 2]!;
        if (prev > 0n) {
          ret1hBps.set(sym, ((latest - prev) * BPS) / prev);
        }
      }

      if (series.length >= PARAMS.momentumWindowBars + 1) {
        const base = series[series.length - 1 - PARAMS.momentumWindowBars]!;
        if (base > 0n) {
          mom12Bps.set(sym, ((latest - base) * BPS) / base);
        }
      }

      if (series.length >= PARAMS.minHistoryBars) {
        const start = Math.max(0, series.length - PARAMS.lookbackBars);
        let peak = 0n;
        for (let i = start; i < series.length; i++) {
          if (series[i]! > peak) peak = series[i]!;
        }
        if (peak > 0n) {
          const dd = ((latest - peak) * BPS) / peak;
          ddBps.set(sym, dd);
          ddSum += dd;
        }
      }
    }

    const retStart = Math.max(0, this.#basketReturns.length - PARAMS.lookbackBars);
    const retCount = this.#basketReturns.length - retStart;
    let absSum = 0n;
    for (let i = retStart; i < this.#basketReturns.length; i++) {
      absSum += absBig(this.#basketReturns[i]!);
    }

    return {
      ddBps,
      mom12Bps,
      ret1hBps,
      basketDdBps: ddBps.size > 0 ? ddSum / BigInt(ddBps.size) : 0n,
      basketMadBps: retCount > 0 ? absSum / BigInt(retCount) : 0n,
    };
  }

  #collectExits(
    state: BarsState,
    seq: number,
    fresh: Set<string>,
    orders: OrderInput[],
  ): Set<string> {
    const exiting = new Set<string>();
    const scoredBar = seq - state.warmupBars;

    for (const entry of state.hello.symbols) {
      if (orders.length >= state.hello.caps.max_orders_per_bar) break;
      const sym = entry.symbol;
      if (!fresh.has(sym)) continue;
      const held = state.positions.get(sym);
      if (held === undefined || held.qty <= 0n) continue;

      const info = this.#openInfo.get(sym) ?? {
        entrySeq: seq,
        tier: 1 as PositionTier,
        peakValue: held.cost,
      };
      const markVal = state.value(sym, held.qty);
      if (markVal > info.peakValue) {
        info.peakValue = markVal;
      }
      this.#openInfo.set(sym, info);

      const age = seq - info.entrySeq;
      if (info.tier === 4) {
        const stopHit = markVal * BPS <= held.cost * (BPS - PARAMS.probeStopLossBps);
        const holdLimit = scoredBar >= 60 ? PARAMS.probeLateHoldBars : PARAMS.probeHoldBars;
        if (stopHit || age >= holdLimit) {
          this.#pushSell(state, orders, sym, held.qty, stopHit, PARAMS.sellMaxSlippageBps);
          exiting.add(sym);
        }
        continue;
      }

      const stopHit = markVal * BPS <= held.cost * (BPS - PARAMS.stopLossBps);
      const armed = this.#isArmedT1(info, held.cost);
      const trailHit = armed && markVal * BPS <= info.peakValue * (BPS - PARAMS.trailGivebackBps);
      const holdLimit = armed ? PARAMS.armedMaxHoldBars : PARAMS.unarmedMaxHoldBars;

      if (stopHit || trailHit || age >= holdLimit) {
        this.#pushSell(state, orders, sym, held.qty, stopHit, PARAMS.sellMaxSlippageBps);
        exiting.add(sym);
      }
    }

    return exiting;
  }

  #collectEntriesAndRotation(
    state: BarsState,
    seq: number,
    fresh: Set<string>,
    snapshot: MarketSnapshot,
    exiting: Set<string>,
    orders: OrderInput[],
    minSlice: bigint,
  ): void {
    const candidates: { sym: string; dd: bigint }[] = [];

    for (const entry of state.hello.symbols) {
      const sym = entry.symbol;
      if (!fresh.has(sym) || state.positions.has(sym) || exiting.has(sym)) continue;
      if ((this.#cooldownUntilSeq.get(sym) ?? -1) > seq) continue;
      const dd = snapshot.ddBps.get(sym);
      if (dd !== undefined && dd <= -PARAMS.symbolDdTriggerBps) {
        candidates.push({ sym, dd });
      }
    }

    candidates.sort((a, b) => (a.dd < b.dd ? -1 : a.dd > b.dd ? 1 : 0));

    const maxSlots = Math.min(PARAMS.maxT1Positions, state.hello.caps.max_open_positions);
    const freeSlots = maxSlots - state.positions.size;
    let cashRemaining = state.cash;
    let bought = 0;

    for (const cand of candidates) {
      if (
        bought >= PARAMS.maxBuysPerBar ||
        bought >= freeSlots ||
        orders.length >= state.hello.caps.max_orders_per_bar
      ) {
        break;
      }

      const targetSlice = (PARAMS.t1TargetWeightBps * state.equity) / BPS;
      const slice = minBig(targetSlice, minBig(state.weightRoom(cand.sym), cashRemaining));
      if (slice < minSlice) continue;

      const impact = state.impactBps(cand.sym, slice);
      if (impact === null || impact > PARAMS.maxEntryImpactBps) continue;

      this.#pushBuy(state, orders, cand.sym, slice, 1);
      cashRemaining -= slice;
      bought++;
    }

    if (
      bought === 0 &&
      orders.length === 0 &&
      candidates.length > 0 &&
      state.positions.size > 0 &&
      (freeSlots <= 0 || cashRemaining < minSlice)
    ) {
      this.#tryRotate(state, seq, fresh, snapshot.ddBps, orders, candidates[0]!);
    }
  }

  #tryRotate(
    state: BarsState,
    seq: number,
    fresh: Set<string>,
    ddBps: Map<string, bigint>,
    orders: OrderInput[],
    bestCandidate: { sym: string; dd: bigint },
  ): void {
    let shallowestNonT1: { sym: string; qty: bigint; dd: bigint } | null = null;
    let shallowestT1: { sym: string; qty: bigint; dd: bigint } | null = null;

    for (const entry of state.hello.symbols) {
      const sym = entry.symbol;
      if (!fresh.has(sym)) continue;
      const held = state.positions.get(sym);
      if (held === undefined || held.qty <= 0n) continue;
      const dd = ddBps.get(sym);
      const info = this.#openInfo.get(sym);
      if (dd === undefined || info === undefined) continue;

      if (info.tier !== 1) {
        if (shallowestNonT1 === null || dd > shallowestNonT1.dd) {
          shallowestNonT1 = { sym, qty: held.qty, dd };
        }
      } else if (
        !this.#isArmedT1(info, held.cost) &&
        seq - info.entrySeq >= PARAMS.minRotateHoldBars &&
        dd - bestCandidate.dd >= PARAMS.rotateSpreadBps
      ) {
        if (shallowestT1 === null || dd > shallowestT1.dd) {
          shallowestT1 = { sym, qty: held.qty, dd };
        }
      }
    }

    const victim = shallowestNonT1 ?? shallowestT1;
    if (victim !== null) {
      this.#pushSell(state, orders, victim.sym, victim.qty, false, PARAMS.sellMaxSlippageBps);
    }
  }

  #isArmedT1(info: OpenPositionInfo, cost: bigint): boolean {
    return info.tier === 1 && info.peakValue * BPS >= cost * (BPS + PARAMS.takeProfitArmBps);
  }

  #collectProbeFloor(
    state: BarsState,
    seq: number,
    fresh: Set<string>,
    snapshot: MarketSnapshot,
    orders: OrderInput[],
    minSlice: bigint,
  ): void {
    const scoredBar = seq - state.warmupBars;
    if (
      orders.length > 0 ||
      this.#filledTrades >= PARAMS.minTradesTarget ||
      scoredBar < PARAMS.probeWindowStartBar ||
      scoredBar > PARAMS.probeWindowEndBar
    ) {
      return;
    }

    let openProbes = 0;
    for (const [sym, info] of this.#openInfo) {
      if (info.tier === 4 && state.positions.has(sym)) {
        openProbes++;
      }
    }

    const target = scoredBar >= 60 ? 8 : scoredBar >= 52 ? 6 : scoredBar >= 44 ? 4 : 2;
    if (this.#filledTrades + openProbes >= target) {
      return;
    }

    const slotsLeft = state.hello.caps.max_open_positions - state.positions.size;
    const needed = Math.min(
      PARAMS.maxBuysPerBar,
      Math.ceil((target - this.#filledTrades - openProbes) / 2),
      slotsLeft,
      state.hello.caps.max_orders_per_bar - orders.length,
    );
    if (needed <= 0) {
      return;
    }

    const candidates: { sym: string; mom12: bigint | null; dd: bigint }[] = [];
    for (const entry of state.hello.symbols) {
      const sym = entry.symbol;
      if (!fresh.has(sym) || state.positions.has(sym)) continue;
      if ((this.#cooldownUntilSeq.get(sym) ?? -1) > seq) continue;
      const dd = snapshot.ddBps.get(sym);
      if (dd !== undefined) {
        candidates.push({ sym, mom12: snapshot.mom12Bps.get(sym) ?? null, dd });
      }
    }

    candidates.sort((a, b) => {
      if (a.mom12 !== null && b.mom12 !== null && a.mom12 !== b.mom12) {
        return a.mom12 > b.mom12 ? -1 : 1;
      }
      if ((a.mom12 === null) !== (b.mom12 === null)) {
        return a.mom12 !== null ? -1 : 1;
      }
      return a.dd < b.dd ? -1 : a.dd > b.dd ? 1 : 0;
    });

    let cashRemaining = state.cash;
    let bought = 0;
    for (const cand of candidates) {
      if (bought >= needed) break;
      const targetSlice = (PARAMS.probeWeightBps * state.equity) / BPS;
      const slice = minBig(targetSlice, minBig(state.weightRoom(cand.sym), cashRemaining));
      if (slice < minSlice) continue;
      const impact = state.impactBps(cand.sym, slice);
      if (impact === null || impact > PARAMS.maxEntryImpactBps) continue;

      this.#pushBuy(state, orders, cand.sym, slice, 4);
      cashRemaining -= slice;
      bought++;
    }
  }

  #pushBuy(
    state: BarsState,
    orders: OrderInput[],
    symbol: string,
    notional: bigint,
    tier: PositionTier,
  ): void {
    const clientId = state.clientId();
    this.#pendingBuys.set(clientId, tier);
    orders.push({
      side: 'buy',
      client_id: clientId,
      symbol,
      notional_quote_units: notional,
      max_slippage_bps: PARAMS.buyMaxSlippageBps,
    });
  }

  #pushSell(
    state: BarsState,
    orders: OrderInput[],
    symbol: string,
    qty: bigint,
    isStop: boolean,
    maxSlippageBps: number,
  ): void {
    const clientId = state.clientId();
    this.#pendingStopSells.set(clientId, isStop);
    orders.push({
      side: 'sell',
      client_id: clientId,
      symbol,
      qty,
      max_slippage_bps: maxSlippageBps,
    });
  }
}

const bot = new HourlyDipBot();

await runBars({
  onHello(state) {
    bot.handleHello(state);
  },
  onBatch(state, batch) {
    return bot.handleBatch(state, batch);
  },
});
