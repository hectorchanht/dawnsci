# DawnSci

**[繁體中文](README.md) | [English](README.en.md)**

**Verified numbers, or it says so.**

A Dawn Studio project — live at https://dawnsci.dawnstudio.app

## Files

- `index.html` — the public page: END GOAL, ROADMAP, STATUS, and the searchable oracle table.
- `oracle.js` — the single source of every number on the page (25 Grade A entries + the refused list), its rules and its renderer.
- `values.json` — the same answers and refusals as plain JSON (`dawnsci.values/v1`), generated from `oracle.js` by `node scripts/build-values.js`; `test.js` fails when it is out of date. OpenOracle reads it live.
- `cli.js` — the CLI: `dawnsci ask <quantity>`, `dawnsci mcp`. Formats only; every number comes from `oracle.js`.
- `mcp.js` — the MCP server (stdio): tool `dawnsci_ask`, a thin wrapper over `DawnSciOracle.ask()`.
- `mcp-sdk-check.js` — conformance check: drives the server with the official MCP SDK client (CI runs it).
- `package.json` — makes the repo runnable as `npx github:hectorchanht/dawnsci` (private: not published to npm).
- `llms.txt` — the entry point for AIs: what DawnSci answers, how to ask it, and the bridge to OpenVehicle (facts).
- `test.js` — seam tests: `node test.js` (offline), `node test.js --live` (also checks the deployed `index.html`, `oracle.js`, `cli.js`, `mcp.js`, `llms.txt` MD5 against the repo; `llms.txt` must be served as `text/plain`, not the HTML fallback).

## CLI

```sh
npx github:hectorchanht/dawnsci ask "speed of light"   # value, unit, exact/uncertainty, grade, source
npx github:hectorchanht/dawnsci ask G --json           # dawnsci.answer/v1 JSON
npx github:hectorchanht/dawnsci ask hubble             # R — refused, with the reason
npx github:hectorchanht/dawnsci list                   # every graded id
```

Exit codes: `0` graded answer · `1` refused or no match · `2` usage error · `3` ambiguous (several graded matches — ask by id; DawnSci never picks one for you).

`--json` emits the source-graded answer format `dawnsci.answer/v1` (roadmap item 4): `grade` is `A` (primary/definitional source), `B` (secondary — reserved, none served yet) or `R` (refused). An `A` answer carries `id, symbol, quantity{en,zh}, value, num, unit, exact, uncertainty, basis{en,zh}, source, computed, checked, page`; an `R` answer carries `reason` (`refused` | `no-match` | `ambiguous` | `empty`) and `why{en,zh}`, plus `refused_id` or `candidates` — and never a value.

Why `npx github:` and not the npm registry: GitHub is already the one place DawnSci is deployed from (a push to `main` deploys the page), so the CLI ships from the same commit with no second copy to drift and no registry account to hold. Cost: the first run needs git and fetches the repo.

The core is `DawnSciOracle.ask(q)` in `oracle.js`; the MCP server wraps the same function.

## MCP server (agents)

```sh
claude mcp add dawnsci -- npx -y github:hectorchanht/dawnsci mcp
```

Any MCP client: `{"mcpServers": {"dawnsci": {"command": "npx", "args": ["-y", "github:hectorchanht/dawnsci", "mcp"]}}}`.

- One tool, `dawnsci_ask {quantity}` → the `dawnsci.answer/v1` object, unchanged, as `structuredContent` (with an `outputSchema`) and as JSON text. Read-only, idempotent, no network.
- **Refusals are results, not errors** (`isError: false`, `grade: "R"`, no value). The MCP spec reserves `isError` for execution errors the model should self-correct and retry; a refusal is DawnSci's final answer, and "recovering" from it by recalling a value is the hallucination DawnSci exists to stop. Sibling OpenVehicle makes the same call for its `none` state. `isError: true` is used only for a missing or oversized `quantity`.
- Protocol: dual-era — `initialize` for clients on 2025-11-25 and earlier (what the current SDKs speak), per-request `_meta` version + `server/discover` for 2026-07-28. Newline-delimited JSON-RPC on stdout only; exits when stdin closes.
- Seams: `node test.js` drives `node cli.js mcp` as a real process (tools/list, answer, refusal, ambiguous, JSON shape vs `outputSchema`, errors, both protocol eras); `node mcp-sdk-check.js` drives it with the official SDK client; `node mcp-sdk-check.js -- npx -y github:hectorchanht/dawnsci mcp` checks the shipped one.

Bridges: Dawn AI's remedy table names DawnSci as the cure for number hallucination — an agent wires this MCP server (or calls `dawnsci ask … --json`) and asks before stating a constant, instead of recalling one. Pair it with OpenVehicle's MCP for facts.

OpenVehicle (https://openvehicle.dawnstudio.app/llms.txt) is the facts sibling: it names DawnSci for numbers, and DawnSci's `llms.txt` names it back — API `GET /api/check?claim=`, MCP `https://openvehicle.dawnstudio.app/mcp`. DawnSci's MCP tool description and server instructions name OpenVehicle the same way (tested).

## Functions (pure mathematics you call)

`DawnSciOracle.xyk.swap({ x, y, out, fee })` — constant product x·y = k: take `out` of X from a pool holding x of X and y of Y → `x1, y1, k0, k1, pay, priceBefore, priceAfter, avgPrice, impact` (format `dawnsci.fn/v1`, grade `A`). `fee` is `0` or `0.003` (Uniswap v2's 0.3%, paid on the amount in and kept in the pool). Bad input (out ≤ 0, out ≥ x, non-numbers, any other fee) is refused: grade `R`, `reason: "bad-input"`, a bilingual `why`, no number. Grade A because `test.js` recomputes every case against Uniswap v2's own integer `getAmountIn` (BigInt, 18 / 6 decimals). Load `https://dawnsci.dawnstudio.app/oracle.js` in a page to use it; OpenDeFi's pool toy (https://opendefi.dawnstudio.app/#pool) takes every number from it. Not yet served by the CLI / MCP tool (constants only there).

`DawnSciOracle.il.loss({ r })` — impermanent loss of a 50/50 constant-product LP position when the price of X (in Y) moves by `r = P1 / P0` (fee off): `loss = 2·√r / (1 + r) − 1`, with `lpValue = √r` and `holdValue = (1 + r) / 2` for a deposit worth 1 at P0 (format `dawnsci.fn/v1`, grade `A`). Never a gain; 0 at r = 1; `loss(r) = loss(1/r)`; price ×2 → −5.72%, ×4 → −20%. Bad input (r ≤ 0, non-numbers, ±Infinity) is refused: grade `R`, `reason: "bad-input"`, no number. Grade A because `test.js` recomputes it without the formula: it moves a 10 ETH / 20,000 USDC pool to the new price with one fee-off `xyk.swap` and compares LP value against holding. OpenDeFi's impermanent-loss lesson (https://opendefi.dawnstudio.app/#trap-il) takes every figure from it.

`DawnSciOracle.apy.fromRate({ rate, n })` — compounding: a return of `rate` per period (0.03 = 3%), `n` periods a year (365 daily, 52 weekly, 12 monthly) → `apr = rate·n` (simple), `growth = (1 + rate)^n` (what 1 becomes in a year, every period reinvested), `apy = growth − 1`, `doubling = ln 2 / ln(1 + rate)` periods (format `dawnsci.fn/v1`, grade `A`). `DawnSciOracle.apy.fromApr({ apr, n })` is the same from a yearly APR (`rate = apr / n`): 12% APR monthly → 12.68% APY. 3% a day → ×48,483 in a year, doubling every 23.4 days. Bad input (rate or apr ≤ 0, rate ≥ 10, n not a whole number 1–8,784, non-numbers, a result too large to represent) is refused: grade `R`, `reason: "bad-input"`, no number. Grade A because `test.js` recomputes growth with exact BigInt fractions, period by period (no `Math.pow`, no logarithm), and checks doubling sits between the periods where the exact balance crosses 2. OpenDeFi's fake-APY lesson (https://opendefi.dawnstudio.app/#trap-apy) takes every figure from it.
`DawnSciOracle.liq.price({ collateral, debt, threshold, price? })` — leverage liquidation: `collateral` coins deposited, `debt` borrowed, `threshold` = the loan-to-value at which the lender may sell the collateral (a lender's "margin call at 83.33% LTV" is `0.8333`; Aave calls it the liquidation threshold) → `liqPrice = debt / (collateral·threshold)`, the coin price at which the health factor reaches 1; with the current `price` also `drop = 1 − liqPrice / price`, `health`, `ltv` and `liquidatable` (format `dawnsci.fn/v1`, grade `A`). `DawnSciOracle.liq.health({ collateral, price, debt, threshold })` → `value = collateral·price`, `ltv = debt / value`, `health = value·threshold / debt`, `liquidatable = health < 1`. Borrow at 70% LTV with a margin call at 83.33% → a 16.0% fall is enough. Bad input (any input ≤ 0 or not a finite number, threshold ≥ 1, a result too large to represent) is refused: grade `R`, `reason: "bad-input"`, no number. Grade A because `test.js` recomputes it with exact BigInt fractions and checks a price bracket: just below `liqPrice` the exact health (collateral·price·threshold ≥ debt, decided by cross-multiplication) is under 1, just above it is not. OpenDeFi's leverage-liquidation lesson (https://opendefi.dawnstudio.app/#trap-liq) takes every figure from it.

`DawnSciOracle.rug.pull({ x, y, share, fee })` — a rug pull on a constant-product pool holding `x` of a token and `y` of the coin it trades against: an insider whose LP tokens are not locked owns `share` of the pool, withdraws that share of both reserves (`takeX`, `takeY`), then sells every withdrawn token back into what is left (`dumpY`, Uniswap v2 getAmountOut; `fee` 0 or 0.003, kept in the pool) → `gotY = takeY + dumpY` (what they walk away with), `x1`, `y1`, `priceBefore`, `priceAfter`, `drop = 1 − priceAfter / priceBefore` and `left = y1 / y` (the coin still there for every other holder to sell into) (format `dawnsci.fn/v1`, grade `A`). Fee off, `drop = 1 − (1 − share)²` and `left = (1 − share)²` whatever the pool size: pull 10% → a 19% fall, 81% of the coin left. Bad input (reserves ≤ 0 or not finite, `share` not strictly between 0 and 1, any other fee, a result too large or small to represent) is refused: grade `R`, `reason: "bad-input"`, no number. Grade A because `test.js` recomputes it with exact BigInt fractions and replays the dump through `xyk.swap` (taking `dumpY` out of the pulled pool must cost exactly the tokens pulled). OpenDeFi's rug-pull lesson (https://opendefi.dawnstudio.app/#trap-rug) takes every figure from it.

`DawnSciOracle.bridge.drain({ locked, wrapped, minted, drained })` — a lock-and-mint bridge after a hack. The bridge holds `locked` real coins in its vault on one chain while `wrapped` copies circulate on another, each meant to redeem for one coin. A hack mints `minted` copies with no coin locked behind them and/or takes `drained` coins out of the vault (both default to 0) → `lockedAfter = locked − drained`, `wrappedAfter = wrapped + minted`, `backingBefore = locked / wrapped`, `backing = lockedAfter / wrappedAfter` (coins behind each copy), `redeem = min(1, backing)` (what one copy can claim if the vault pays every holder pro rata), `haircut = 1 − redeem`, `shortfall = max(0, wrappedAfter − lockedAfter)` (coins missing) and `unpaid = shortfall / wrappedAfter` (paid first come, first served at 1:1, the share of copies that get nothing) (format `dawnsci.fn/v1`, grade `A`). A vault of 360,000 coins behind 360,000 copies, then 120,000 copies minted with nothing behind them → each copy redeems 0.75 coin, 120,000 coins short. Bad input (`locked`, `minted`, `drained` below zero or not finite, `wrapped` not above zero, `drained` above `locked`, a result too large or small to represent) is refused: grade `R`, `reason: "bad-input"`, no number. Grade A because `test.js` recomputes it with exact BigInt fractions and runs a first-come redemption one copy at a time (the copies paid in full must equal the coins left). OpenDeFi's bridge-hack lesson (https://opendefi.dawnstudio.app/#trap-bridge) takes every figure from it.

## Oracle rules

- Grade A only: a primary or definitional source — BIPM SI, NIST CODATA 2022, NIST SP 811 — or pure mathematics that `test.js` recomputes.
- Sources must be `https` on a primary host (`bipm.org`, `nist.gov`; `oeis.org` for digit references).
- Measured constants show their CODATA standard uncertainty; exact ones say "exact".
- Anything that cannot be graded gets no number. It is listed as Refused (grade R) with the reason.
- The shown value string must equal its numeric value, and derived values (R, F, σ, eV) are recomputed from the defining constants.
- STATUS on the page must state the real graded and refused counts (tested).

URL = state: `?q=<search>`, `?lang=zh`, `#c-<id>` for one entry (for example `#c-g`).

Pages is git-connected: a push to `main` deploys.

Built in the open by one human + AI — Dawn Studio.
