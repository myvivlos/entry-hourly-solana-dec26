# Plan: `entry-hourly-solana-dec26` (`u-anhtan7d123-hourly-solana-trading-bb48c7e2`)

## 1. Objective and Judging Criteria

Author a fresh, strictly causal, deterministic hourly paper-trading bot (`main.ts`, single file, zero dependencies, erasable TypeScript, Node 22+, pure `bigint`, `node main.ts` entrypoint) for make.fun bounty `u-anhtan7d123-hourly-solana-trading-bb48c7e2` (**"Hourly Solana Trading Bot Sprint (Dec 26): Free Entry, Top 10 Paid"**).

Exact judging criteria quoted from `RULES.txt` and `competition.yaml`:

- **Template & Primary Metric**: Template `solana-bars-1h` on `bars-forward-72h`. *"Ranking: Net PnL (Net PnL (micro-USDC)), higher is better; an entry whose two executions disagree is not ranked"* (`performance.metrics.net_pnl_quote_units`, `sorting: desc`; exact ties break by earlier receipt, then lower entry id).
- **Guardrails**: *"Minimum bar: at least 8 trades and a maximum drawdown of 25% or less; entries that miss it rank below every entry that meets it"* (`min_trades: 8`, `min_distinct_symbols: 0`, `max_drawdown: "0.250000000"`). Only the bot's own `status === 'filled'` orders count toward `trades` (harness `_flatten_*` closes and rejected orders do not).
- **Beat-Buy-and-Hold Prize Rule & Margin-Interval Clause**: *"The house replay template scores each entry on the final window the house collects after the deadline. A placement reward needs a better score than the best of the house baselines (bars/baselines/buy-and-hold): that score alone where make.fun's automation finalizes the bounty, and where an admin finalizes it, that score with the 90% intervals of its margin over that baseline per asset and per block of time both above 0."* (`prize_requires_beating_baseline: true`, `house_holds_places: true`, `automation.lifecycle: true`, `interval: { level: "0.900000000", resamples: 1000, block_hours: 2 }`). A house bot finishing in a paid place holds that place and its prize refunds to the sponsor.
- **Determinism & Sandbox**: *"Harness: agent-fun/bars-replay/v1 in a sandbox with no network, each entry executed twice; the two action logs must match byte for byte."* Strictly causal; no clock, no `Math.random()`, no env reads (`env_secrets: false`); limits `cpus: 1`, `memory_mb: 1024`, `pids: 64`, `wall_budget_sec: 1800`, grader Node `22.23.4`.
- **Market Mechanics**: `10,000` USDC start (`quote_units: "10000000000"`, `quote_scale: 6`), 7 symbols (`FARTCOIN`, `JITOSOL`, `POPCAT`, `RAY`, `SOL`, `WETH`, `WIF`), `1h` bars, `latency_bars: 1`, `fee_bps: 10`, `slippage_bps: 5`, `min_notional_quote_units: "1000000"`, constant-product impact `(1 + a/D1 + a/D2)`, `max_weight_bps: 2500`, `max_orders_per_bar: 16`, `max_open_positions: 10`, `shorts: false`, `leverage: false`.
- **Practice Cut (`final_entries: 500`)**: *"The final grades the 500 entries the practice board ranks highest, and any entry the grader had not finished with."* Drawn once at deadline; cut entries are never replayed in final or paid.
- **Prizes & Deadlines**: Free entry (`Force_Last`, `max_per_day: 5`, `license: osi`, `repo_created_after_open: true`); 10 paid places sharing `$2.05` escrowed USDC (`$0.51 / $0.35 / $0.25 / $0.20 / $0.15 / $0.13 / $0.12 / $0.12 / $0.11 / $0.11` in `RULES.txt` payout curve & `competition.yaml` `prizes`; summary text rounds `$2.00`). Opened `2026-12-26T08:02:00Z`; entry deadline `2026-12-28T00:00:00Z` (on-chain entries commit `2026-12-28T00:10:00.000Z`); unseen final window `2026-12-28T00:00:00Z .. 2026-12-31T00:00:00Z` (3 whole UTC days = 72h; gap rule rejects/replaces once if any asset misses `> 2%` of hours). Dev window (`dataset/manifest.json` `dataset_sha256: aa04a49f...`, 136 bars `2026-10-29T00:00Z..2026-11-03T16:00Z`) is a down window (`buy-and-hold -869.34`, `macd-cci -20.22`, `hold-cash 0`; sibling entry `+450.68` sat rank 176/1,323; memorized `~+3,142` dev leaders are ignored).
- **Transcript Gate Thresholds (`RULES.txt`)**: `transcripts_present`, `transcripts_recorded` (`handed_over_places: none`), `thinking_wellformed` (`max_step_back_sec: 60`), `thinking_in_window` (`clock_skew_sec: 60`, after `2026-12-26T08:02:00Z`), `thinking_committed`, `thinking_reproduces` (`min_reproduced: 0.3` / 30%, entrypoints `main.ts, main.py`), `thinking_on_task` (`min_terms: 3` of `hello, batch, orders, bar`), `thinking_turns` (`min_assistant_turns: 5`), `thinking_priced` (`min_priced_share: 1` warning-only, `min_self_reported_usage_share: 0.5`, `max_self_reported_tokens_per_sec: 500`, `min_muse_app_usage_rows: 1`), `thinking_revised` (`min_file_writes: 2`), `thinking_fresh` (`min_fresh_share: 1`, `clock_skew_sec: 60`), `transcripts_run_record` (`required_from: 2026-11-17T00:00:00Z`), `thinking_own_work` (`run_min_lines: 3`, `rival_min_lines: 20`, `rival_min_share: 0.1`, `rival_file_min_lines: 20`, `rival_file_share: 0.5`, `remote_min_lines: 100`, `remote_min_share: 0.4`).

---

## 2. Files Created/Touched and Files That Must NOT Be Touched

- **Created/Touched**:
  - This turn (plan mode only): `/home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26/plan.md`.
  - Build phase: `/home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26/main.ts` authored completely fresh in this session (zero deps, erasable TypeScript, importing only `./vendor/makefun-bars.ts`, revised across `>= 2` assistant writes for `thinking_revised`).
- **Must NOT Be Touched or Committed**:
  - Kit `/home/mika/workspace/vivlos/misc/makefun/u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit` (**READ ONLY**).
  - Sibling `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar-dec26` and older `/home/mika/workspace/vivlos/misc/makefun/entry-solana-1h-bar` (**READ ONLY**; never copy any file byte for byte).
  - `vendor/makefun-bars.ts` (already committed at `162fa12`, byte-identical to kit `sdk/makefun-bars.ts`, sha256 `9677370b0ab7e759c486a929afc95a11fb0fb32c7ec37053d3ebabd426aec5c8`).
  - `README.md` (fixed with the three live make.fun badges/links), `LICENSE`, `.makefun/owner.json`, and `.gitignore`.
  - `out/`, scratch files, `*.tar.gz` bundles, `*.log`, `*.tmp` (never committed).

---

## 3. Strategy Design

Start from the sibling entry's **V1+V2+V3** design (`+450.684699` USDC on dev, `24` trades over all `7` symbols, `83.3%` win rate, `3.9%` max drawdown, `36.9%` exposure, Sharpe `0.0736`, fees `$59.99`, net at 2x fees `+390.32`, `0` rejected): a pure-`bigint` (`BPS = 10_000n`) cash-default Tier-1 dip-rotation engine with trailing take-profit (extended armed hold), two-stage drawdown brake, and a deterministic trade-count probe floor. All tie-breaks follow `state.hello.symbols` order for byte-identical determinism.

### 3.1 Strictly Causal Features (Updated Every Batch Including Warmup)

Track `fresh = new Set(batch.bars.map(b => b.symbol))`, per-symbol `closes` arrays, and equal-weight 1h basket returns `basketRets` (missing bars append nothing):

- **Per-symbol 24h drawdown (`ddBps`)**: for `closes[sym].length >= 12` (`MIN_HISTORY_BARS`), `peak = max(last 24 closes)`, `ddBps = ((curr - peak) * BPS) / peak` (`<= 0n`).
- **Rolling basket drawdown (`basketDdBps`)**: equal-weight mean of `ddBps` over fresh ready symbols; require `ddBySym.size * 2 >= state.hello.symbols.length` before emitting entries or exits.
- **Realized basket volatility (`basketMadBps`)**: mean `|retBps|` over the last `<= 24` entries in `basketRets` (maintained in the feature snapshot; unused by entries while Tier 2 stays disabled under V1).
- **12h momentum (`mom12hBps`) & 1h return (`ret1hBps`)**: `mom12hBps = ((c[t] - c[t - 12]) * BPS) / c[t - 12]` when `closes.length >= 13` (ranks floor probes); `ret1hBps = ((c[t] - c[t - 1]) * BPS) / c[t - 1]` when `closes.length >= 2` (available for H3).

### 3.2 Core Rules, Caps, and Constants (Sibling `V1+V2+V3` + Two Zero-Dev-Impact Hardenings)

| Component | Exact Specification |
|---|---|
| **Fill sync** | Assign explicit `state.clientId()` per order; track `pendingBuyTier` (`1 \| 4`) & `pendingSellIsStop`. On each batch, process **only** `f.status === 'filled'`: increment `filledTrades`, record `entryMeta = { entrySeq: batch.seq, tier, peakValue: held.cost }` on buy, remove `entryMeta` (if flat) and set `cooldownUntil` on sell, then clear pending maps. |
| **Drawdown brake** | Evaluated first after `if (state.warmingUp) return []`. Track `peakEquity` and `brakePeakEquity`; reset `brakePeakEquity = state.equity` on `batch.seq === brakeUntilSeq`. **Hard stop (V3)**: drawdown `>= 1200 bps` (`12%`) from `peakEquity` -> set `hardStopped = true` and liquidate all open positions on fresh bars (emergency slippage `1000 bps`); **defensive hardening #1**: while `hardStopped`, retry liquidation on fresh bars if any sell was rejected (`no_bar`/`max_slippage`) until `positions.size === 0`, then stay flat permanently. **Soft brake**: when `batch.seq >= brakeUntilSeq` and drawdown `>= 800 bps` (`8%`) from `brakePeakEquity` -> liquidate all and pause new entries for `12` bars. |
| **Exits (before entries)** | Iterate `state.hello.symbols` in universe order (respecting `orders.length < caps.max_orders_per_bar = 16`). For each held symbol in `fresh`, update `peakValue = max(peakValue, val)` and `age = batch.seq - entrySeq`. **Probes (`tier 4`)**: exit on `-300 bps` stop loss or `age >= (scoredBar >= 60 ? 2 : 3)`. **Tier 1**: stop loss `val * BPS <= cost * 9300n` (`-700 bps`); trailing TP armed when `peakValue * BPS >= cost * 10350n` (`+350 bps`) and triggered on `100 bps` giveback (`val * BPS <= peakValue * 9900n`); time stop `18` bars unarmed, extended to `36` bars while armed (**V2**). If `batch.seq < brakeUntilSeq`, return exits only. |
| **Entry tiers** | **Tier 1 only (V1 — Tier 2 disabled because small-dip entries had negative dev expectancy)**: fire when `basketDdBps <= -350n`; eligible symbols are fresh, unheld, non-exiting, cooldown-expired, with `ddBps <= -500n`, sorted ascending by `ddBps` (deepest washout first, universe order tie-break). |
| **Sizing & caps** | `t1MaxPositions = 4`, `maxNewBuysPerBar = 2`, `t1WeightBps = 2450n` (`50 bps` buffer below `max_weight_bps = 2500`). For each candidate while `bought < min(2, freeSlots)` and `orders.length < caps.max_orders_per_bar (16)`: `slice = min((2450n * equity) / BPS, state.weightRoom(sym), cashLeft)`. Skip if `slice < max((100n * equity) / BPS, min_notional_quote_units)` or `state.impactBps(sym, slice) > 75n`. Slippage caps: `buy = 200 bps`, `sell = 300 bps` (`1000 bps` for brake liquidations). |
| **Rotation** | When Tier 1 active, `bought === 0`, `orders.length === 0`, candidates exist, and `freeSlots <= 0 || cashLeft < minSlice`: emit 1 non-stop sell for the shallowest held non-T1 position (e.g. an open probe), else the shallowest held T1 position with `age >= 2` and `held.ddBps - bestCand.ddBps >= 300n`. |
| **Cooldowns** | `6` bars after stop-loss or brake sells; `2` bars after trailing-TP, time-stop, or rotation sells. |
| **Trade floor** | `scoredBar = batch.seq - state.warmupBars`. For `36 <= scoredBar <= 66`, when `orders.length === 0` and `filledTrades < 8`, compare `filledTrades + openProbes` against stepped targets (`2 / 4 / 6 / 8` at `scoredBar >= 36 / 44 / 52 / 60`). Open up to `min(2, ceil((target - filledTrades - openProbes) / 2), caps.max_open_positions - positions.size, caps.max_orders_per_bar - orders.length)` `tier 4` probes (**defensive hardening #2**: use `caps.max_open_positions = 10` so 4 long-held armed T1 slots cannot starve a probe) sized at `150 bps` (`1.5%` equity, `< $0.30` total fee for 4 probes), ranked by highest `mom12hBps` then deepest `ddBps`. Fires `0` times on dev. |

### 3.3 Exposure Posture vs. Beat-Buy-and-Hold and the Per-Asset / Per-Block 90% Margin Clause

This contest combines two filters: **(1)** clearing the **top-500 practice cut** on the `-8.69%` dev window, and **(2)** placing **top 10 of 500** on the unseen 72h final window while beating buy-and-hold — plus, under admin finalization, keeping **both** the per-asset (7 symbols) and per-block (36 two-hour blocks) 90% bootstrap margin intervals strictly `> 0`.

A cash-default dip-rotation posture (`~37%` mean exposure, up to `4` equal-sized `24.5%` slots rotating across all 7 symbols) answers both clauses directly:
- **Per-asset margin breadth**: Buy-and-hold spreads `~14.3%` across all 7 assets from bar 0. Staying flat during sustained sell-offs beats buy-and-hold on every declining asset automatically, while rotating across up to 4 concurrent washouts diversifies gains across the universe rather than betting on one token. On dev, `V1+V2+V3` beat buy-and-hold on **all 7/7 symbols** (`+48` to `+339` USDC per asset; per-asset margin 90% CI `[+925.5, +1707.4]`).
- **Per-block margin stability**: Staying cash-default avoids negative beta drag during downtrend blocks, and entering deep washouts captures outsized rebound blocks (`per-2h-block margin 90% CI [+245.6, +2536.1]` on dev). Keeping `-700 bps` stops and `-800/-1200 bps` portfolio brakes truncates left-tail continuation blocks that would otherwise pull the 5th-percentile block bootstrap below `0`.

### 3.4 Three Single-Change Hypotheses on Top of Fresh `V1+V2+V3` (and Honest Default)

Each hypothesis modifies **one** parameter or **one** rule relative to fresh `V1+V2+V3`:

1. **H1 — Earlier Trailing-TP Arming (`t1TakeProfitArmBps: 350n -> 250n`)** *(1 parameter)*: On dev, 10 of 12 Tier-1 round trips exited on the 18-bar time stop, and several bounced `+2.5%..+3.5%` without arming V2's 36-bar hold. Arming at `+250 bps` (still `> 8x` round-trip cost, locking `>= +150 bps` with the `100 bps` trail) aims to protect modest 72h bounces and reduce 2h-block giveback, at the risk of shaking out early on a `1%` noise wiggle.
2. **H2 — Protect Armed Trailing Winners from Rotation (`!t1Armed` victim guard)** *(1 rule)*: Currently rotation targets the shallowest `ddBps` Tier-1 holding — which can be an already-armed trailing winner that bounced hard. Excluding armed T1 positions from rotation aligns rotation with V2 and avoids swapping a running winner into a falling knife.
3. **H3 — Falling-Knife Stabilization Gate (`ret1hBps >= -100n` on Tier-1 entry)** *(1 rule)*: Require a candidate symbol's latest 1h return to be `>= -100 bps` before entering its 24h washout, targeting fewer vertical-drop entries, lower MAE, and fewer deep negative 2h-block margin outliers (risk: missing exact V-bottom fills or lowering trade count).

**Honest decision rule**: Grade fresh `V1+V2+V3` (with the two zero-dev-impact hardenings) first on Docker. Test H1, H2, H3 individually. Adopt a change **only** if it improves both 1x and 2x-fee dev Net PnL (or strictly improves structural safety with zero dev/2x-fee regression) without weakening guardrails or rolling-72h trade count. **Honest baseline call**: `V1+V2+V3` already has only 12 dev round trips and strong dev/margin metrics, so **shipping the fresh sibling `V1+V2+V3` design (plus the two defensive hardenings)** is the honest default unless a hypothesis shows an unambiguous win.

---

## 4. Ordered Runnable Steps

1. **Check out local branch `entry-hourly-dec26` at scaffold `162fa12` and verify clean repo + SDK parity** (do not push):
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26 \
     && git status --short \
     && git checkout -B entry-hourly-dec26 origin/entry-hourly-dec26 \
     && cmp -s vendor/makefun-bars.ts ../u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit/sdk/makefun-bars.ts && echo "VENDOR_OK"
   ```
2. **Author `main.ts` completely fresh** at `/home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26/main.ts` (single file, zero deps, erasable TypeScript, Node 22+, pure `bigint`, `node main.ts` entrypoint) implementing the `V1+V2+V3` baseline plus the two defensive hardenings.
3. **Grade baseline `V1+V2+V3` twice via Docker (`--worktree`) and commit on `entry-hourly-dec26`**:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-hourly-solana-dec26 --driver docker --worktree \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-hourly-solana-dec26 --driver docker --worktree
   ```
   Verify `status finished`, identical `result_sha256`, dev `net_pnl ~+450.68` USDC, `trades >= 8`, `max_drawdown <= 0.25`, `0` unexpected rejections, then commit:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26 \
     && git add main.ts && git commit -m "feat: author fresh dip-rotation bot with trailing TP, brake, and probe floor"
   ```
4. **Evaluate H1, H2, and H3 one at a time on `--worktree`** (each as a separate edit, satisfying `thinking_revised >= 2`):
   - Edit `main.ts` for H1 -> run `grade-local --kit . --bot ../entry-hourly-solana-dec26 --driver docker --worktree` -> record `net_pnl`, `net_pnl_2x_fees`, `trades`, `max_drawdown`, `rejected`, `result_sha256`.
   - Repeat independently for H2 and H3; select the final `main.ts` per the Section 3.4 rule (or restore fresh `V1+V2+V3` with clean final edit if none beats it) and commit on `entry-hourly-dec26` (never push):
     ```sh
     cd /home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26 \
       && git add main.ts && git commit -m "feat: finalize strategy after single-change dev evaluation"
     ```
5. **Run final committed-HEAD Docker determinism verification (twice) and pre-submit check**:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-hourly-solana-dec26 --driver docker \
     && node cli/makefun.mjs grade-local --kit . --bot ../entry-hourly-solana-dec26 --driver docker \
     && git -C ../entry-hourly-solana-dec26 status --short
   ```
   After bundling transcripts outside the repo (e.g. `/tmp/hourly-dec26-transcripts.tar.gz`), verify:
   ```sh
   cd /home/mika/workspace/vivlos/misc/makefun/u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit \
     && node cli/makefun.mjs check --kit . --repo ../entry-hourly-solana-dec26 --transcripts /tmp/hourly-dec26-transcripts.tar.gz
   ```

---

## 5. Definition of Done

All checks below must pass on committed `HEAD` of branch `entry-hourly-dec26` (never pushed):

- **Dev Score**: `net_pnl > 0` and **`>= +400.00` USDC** (bar to match or beat: sibling's **`+450.684699` USDC**; 2x-fee Net PnL target `>= +390.32` USDC).
- **Guardrails**: `trades >= 8` (expected `24`), `max_drawdown <= 0.25` (expected `~0.039`), `0` protocol errors, `0` unexpected rejected orders.
- **Determinism**: Two runs of `cd /home/mika/workspace/vivlos/misc/makefun/u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit && node cli/makefun.mjs grade-local --kit . --bot ../entry-hourly-solana-dec26 --driver docker` on committed `HEAD` produce **byte-identical `result_sha256`**.
- **Repository & Pre-Submit Gate**: `git -C /home/mika/workspace/vivlos/misc/makefun/entry-hourly-solana-dec26 status --short` is empty; `cmp -s vendor/makefun-bars.ts ../u-anhtan7d123-hourly-solana-trading-bb48c7e2-kit/sdk/makefun-bars.ts` exits `0`; `node cli/makefun.mjs check --kit . --repo ../entry-hourly-solana-dec26 --transcripts <file>` exits `0`.

---

## 6. Risks and Fallbacks

1. **Overfitting the 136-Bar Dev Window**: Only 12 Tier-1 round trips occur on dev, and the `~+3,142` dev leaders memorized the window. Limiting tests to three single-change structural hypotheses (H1–H3) and requiring clear 1x + 2x-fee improvement prevents curve-fitting. **Fallback**: ship fresh `V1+V2+V3` unchanged.
2. **Guardrail Miss (`trades < 8` or `max_drawdown > 0.25`)**: Any variant that drops near `8` trades on 72h windows (e.g. an overly strict H3 filter) or pushes drawdown above `5%` is rejected immediately in favor of verified `V1+V2+V3` parameters (`-350/-500` entry, `+350/100` trailing TP, `18/36` hold, `-700` SL, `-800/-1200` brakes) plus the deterministic probe floor.
3. **Price Gaps or Missing Bars in the Final Window (`Dec 28–31`)**: Features and orders require `fresh` bars and `>= 50%` universe breadth; rejected sells remain in `state.positions` and retry on the next fresh bar (including hard-stop liquidation retries at `1000 bps` slippage); bar-indexed `scoredBar = batch.seq - state.warmupBars` handles gap-rule replacement windows automatically. If dev reveals unexpected `max_slippage` rejections, widen regular caps `200/300 -> 250/400`.
4. **Final Window Is a Monotonic Straight-Up Rally**: Because the strategy is cash-default and waits for `-3.5%` basket / `-5.0%` symbol drawdowns, a steady straight-up rally leaves it mostly in cash, firing only 4 tiny `1.5%` momentum probes (`8` trades) for `~0%` return — forfeiting paid places under the beat-buy-and-hold rule. This trade-off is acceptable because surviving the top-500 practice cut on a `-8.69%` dev window and finishing top 10 of 500 in final rewards specialized drawdown/dip alpha over an always-long hybrid that lags in every regime, while V2's 36-bar armed trailing hold still captures V-shaped dip-then-rally rebounds cleanly.
