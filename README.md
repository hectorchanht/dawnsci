# DawnSci

**[繁體中文](README.md) | [English](README.en.md)**

**數字經核實；未能核實，便如實說明。**

Dawn Studio 項目 — 網站：https://dawnsci.dawnstudio.app

## 檔案

- `index.html` — 公開頁面：END GOAL、ROADMAP、STATUS，以及可搜尋的 oracle 表。
- `oracle.js` — 頁面上每個數字的唯一來源（25 個 Grade A 條目 + 拒答列表），包括其規則及 renderer。
- `values.json` — 同一批答案及拒答的純 JSON（`dawnsci.values/v1`），由 `node scripts/build-values.js` 從 `oracle.js` 產生；過時則 `test.js` fail。OpenOracle 即時讀取此檔。
- `cli.js` — CLI：`dawnsci ask <quantity>`、`dawnsci mcp`。只負責格式；每個數字都來自 `oracle.js`。
- `mcp.js` — MCP server（stdio）：tool `dawnsci_ask`，是 `DawnSciOracle.ask()` 的薄 wrapper。
- `mcp-sdk-check.js` — conformance 檢查：以官方 MCP SDK client 驅動 server（由 CI 執行）。
- `package.json` — 令此 repo 可以用 `npx github:hectorchanht/dawnsci` 執行（private：不發佈到 npm）。
- `llms.txt` — AI 的入口：DawnSci 能回答甚麼、如何提問，以及通往 OpenVehicle（事實）的橋樑。
- `test.js` — seam 測試：`node test.js`（offline）、`node test.js --live`（另外將已 deploy 的 `index.html`、`oracle.js`、`cli.js`、`mcp.js`、`llms.txt` 的 MD5 與 repo 對照；`llms.txt` 必須以 `text/plain` 提供，而不是 HTML fallback）。

## CLI

```sh
npx github:hectorchanht/dawnsci ask "speed of light"   # 值、單位、精確／不確定度、grade、來源
npx github:hectorchanht/dawnsci ask G --json           # dawnsci.answer/v1 JSON
npx github:hectorchanht/dawnsci ask hubble             # R — 拒答，並附原因
npx github:hectorchanht/dawnsci list                   # 每個已評級的 id
```

Exit code：`0` 已評級的答案 · `1` 拒答或沒有相符 · `2` 用法錯誤 · `3` 含糊（有多個已評級的相符項 — 請用 id 查詢；DawnSci 絕不代你選擇）。

`--json` 輸出附來源評級的答案格式 `dawnsci.answer/v1`（roadmap 第 4 項）：`grade` 為 `A`（一手／定義性來源）、`B`（二手 — 預留，目前未有提供）或 `R`（拒答）。`A` 答案帶有 `id, symbol, quantity{en,zh}, value, num, unit, exact, uncertainty, basis{en,zh}, source, computed, checked, page`；`R` 答案帶有 `reason`（`refused` | `no-match` | `ambiguous` | `empty`）及 `why{en,zh}`，另加 `refused_id` 或 `candidates` — 而絕不會有值。

為何用 `npx github:` 而不用 npm registry：GitHub 本來就是 DawnSci 唯一的 deploy 來源（push 到 `main` 即 deploy 頁面），所以 CLI 與頁面出自同一個 commit，沒有會走樣的第二份副本，亦沒有要管理的 registry 帳戶。代價：首次執行需要 git，並要下載此 repo。

核心是 `oracle.js` 內的 `DawnSciOracle.ask(q)`；MCP server 包裝的是同一個 function。

## MCP server（供 agent 使用）

```sh
claude mcp add dawnsci -- npx -y github:hectorchanht/dawnsci mcp
```

任何 MCP client：`{"mcpServers": {"dawnsci": {"command": "npx", "args": ["-y", "github:hectorchanht/dawnsci", "mcp"]}}}`。

- 只有一個 tool，`dawnsci_ask {quantity}` → 原封不動的 `dawnsci.answer/v1` object，以 `structuredContent`（附 `outputSchema`）及 JSON 文字提供。Read-only、idempotent、不使用 network。
- **拒答是結果，不是 error**（`isError: false`、`grade: "R"`、沒有值）。MCP spec 將 `isError` 留給 model 應自行修正並重試的執行錯誤；拒答則是 DawnSci 的最終答案，而憑記憶說出一個值來「補救」，正是 DawnSci 要阻止的 hallucination。姊妹項目 OpenVehicle 對其 `none` 狀態亦採取相同做法。`isError: true` 只用於 `quantity` 缺漏或過長。
- Protocol：dual-era — 2025-11-25 及更早的 client 用 `initialize`（現時的 SDK 所用），2026-07-28 則用每個 request 的 `_meta` version + `server/discover`。stdout 只輸出以換行分隔的 JSON-RPC；stdin 關閉時結束。
- Seam：`node test.js` 將 `node cli.js mcp` 當作真實 process 驅動（tools/list、答案、拒答、含糊、JSON 結構對照 `outputSchema`、error、兩個 protocol era）；`node mcp-sdk-check.js` 以官方 SDK client 驅動；`node mcp-sdk-check.js -- npx -y github:hectorchanht/dawnsci mcp` 檢查已推出的版本。

橋樑：Dawn AI 的 remedy 表將 DawnSci 列為數字 hallucination 的解藥 — agent 接上此 MCP server（或呼叫 `dawnsci ask … --json`），在說出常數之前先查詢，而不是憑記憶作答。事實方面，請配合 OpenVehicle 的 MCP 使用。

OpenVehicle（https://openvehicle.dawnstudio.app/llms.txt）是負責事實的姊妹項目：它在數字方面指向 DawnSci，而 DawnSci 的 `llms.txt` 亦指回它 — API `GET /api/check?claim=`，MCP `https://openvehicle.dawnstudio.app/mcp`。DawnSci 的 MCP tool 描述及 server instructions 亦以同樣方式指向 OpenVehicle（有測試）。

## Functions（可供呼叫的純數學）

`DawnSciOracle.xyk.swap({ x, y, out, fee })` — constant product x·y = k：從持有 x 個 X 及 y 個 Y 的 pool 取出 `out` 個 X，並支付 Y → `x1, y1, k0, k1, pay, priceBefore, priceAfter, avgPrice, impact`（格式 `dawnsci.fn/v1`，grade `A`）。`fee` 為 `0` 或 `0.003`（Uniswap v2 的 0.3%，按投入金額收取並留在 pool 內）。不合規格的輸入（out ≤ 0、out ≥ x、非數字、任何其他 fee）會被拒答：grade `R`、`reason: "bad-input"`、雙語 `why`、沒有數字。評為 Grade A，因為 `test.js` 以 Uniswap v2 自己的整數 `getAmountIn`（BigInt，18 / 6 位小數）重新計算每個 case。在頁面載入 `https://dawnsci.dawnstudio.app/oracle.js` 即可使用；OpenDeFi 的 pool 玩具（https://opendefi.dawnstudio.app/#pool）每個數字都取自它。CLI / MCP tool 尚未提供（該處只有常數）。

`DawnSciOracle.il.loss({ r })` — 50/50 constant-product LP 倉位在 X 的價格（以 Y 計）變動 `r = P1 / P0` 時的 impermanent loss（不計 fee）：`loss = 2·√r / (1 + r) − 1`，而在 P0 時價值為 1 的存入資產，`lpValue = √r`、`holdValue = (1 + r) / 2`（格式 `dawnsci.fn/v1`，grade `A`）。絕不會是收益；r = 1 時為 0；`loss(r) = loss(1/r)`；價格 ×2 → −5.72%，×4 → −20%。不合規格的輸入（r ≤ 0、非數字、±Infinity）會被拒答：grade `R`、`reason: "bad-input"`、沒有數字。評為 Grade A，因為 `test.js` 不用該公式重新計算：它以一次不計 fee 的 `xyk.swap`，將 10 ETH / 20,000 USDC 的 pool 移到新價格，再比較 LP 價值與持有價值。OpenDeFi 的 impermanent loss 課（https://opendefi.dawnstudio.app/#trap-il）每個數字都取自它。

`DawnSciOracle.apy.fromRate({ rate, n })` — 複利：每期回報為 `rate`（0.03 = 3%），每年 `n` 期（每日 365、每週 52、每月 12）→ `apr = rate·n`（單利）、`growth = (1 + rate)^n`（每期都再投資，1 在一年後變成多少）、`apy = growth − 1`、`doubling = ln 2 / ln(1 + rate)` 期（格式 `dawnsci.fn/v1`，grade `A`）。`DawnSciOracle.apy.fromApr({ apr, n })` 相同，但由年度 APR 計起（`rate = apr / n`）：12% APR 按月計 → 12.68% APY。每日 3% → 一年 ×48,483，每 23.4 日翻一倍。不合規格的輸入（rate 或 apr ≤ 0、rate ≥ 10、n 不是 1–8,784 的整數、非數字、結果大得無法表示）會被拒答：grade `R`、`reason: "bad-input"`、沒有數字。評為 Grade A，因為 `test.js` 以精確的 BigInt 分數逐期重新計算增長（不用 `Math.pow`，不用對數），並檢查翻倍時間落在精確結餘越過 2 的前後兩期之間。OpenDeFi 的假 APY 課（https://opendefi.dawnstudio.app/#trap-apy）每個數字都取自它。
`DawnSciOracle.liq.price({ collateral, debt, threshold, price? })` — 槓桿清算：存入 `collateral` 個幣，借入 `debt`，`threshold` = 貸方可以出售抵押品的 loan-to-value（貸方所說的「margin call at 83.33% LTV」即 `0.8333`；Aave 稱之為 liquidation threshold）→ `liqPrice = debt / (collateral·threshold)`，即 health factor 到達 1 時的幣價；如果提供現價 `price`，另有 `drop = 1 − liqPrice / price`、`health`、`ltv` 及 `liquidatable`（格式 `dawnsci.fn/v1`，grade `A`）。`DawnSciOracle.liq.health({ collateral, price, debt, threshold })` → `value = collateral·price`、`ltv = debt / value`、`health = value·threshold / debt`、`liquidatable = health < 1`。以 70% LTV 借入，margin call 在 83.33% → 下跌 16.0% 已經足夠。不合規格的輸入（任何輸入 ≤ 0 或不是有限數字、threshold ≥ 1、結果大得無法表示）會被拒答：grade `R`、`reason: "bad-input"`、沒有數字。評為 Grade A，因為 `test.js` 以精確的 BigInt 分數重新計算，並檢查價格上下界：剛低於 `liqPrice` 時，精確的 health（collateral·price·threshold ≥ debt，以交叉相乘判定）小於 1，剛高於時則不然。OpenDeFi 的槓桿清算課（https://opendefi.dawnstudio.app/#trap-liq）每個數字都取自它。

`DawnSciOracle.rug.pull({ x, y, share, fee })` — 在 constant-product pool 上的 rug pull；pool 持有 `x` 個 token 及 `y` 個與之交易的幣：一名 LP token 未上鎖的內部人擁有 pool 的 `share`，提走兩邊儲備的相應份額（`takeX`、`takeY`），再將提走的 token 全部賣回剩餘的 pool（`dumpY`，Uniswap v2 getAmountOut；`fee` 為 0 或 0.003，留在 pool 內）→ `gotY = takeY + dumpY`（他們帶走的數目）、`x1`、`y1`、`priceBefore`、`priceAfter`、`drop = 1 − priceAfter / priceBefore` 及 `left = y1 / y`（留給其他所有持有人賣出時換取的幣）（格式 `dawnsci.fn/v1`，grade `A`）。不計 fee 時，不論 pool 大小，`drop = 1 − (1 − share)²`，`left = (1 − share)²`：抽走 10% → 下跌 19%，餘下 81% 的幣。不合規格的輸入（儲備 ≤ 0 或並非有限、`share` 並非嚴格介乎 0 與 1、任何其他 fee、結果大得或小得無法表示）會被拒答：grade `R`、`reason: "bad-input"`、沒有數字。評為 Grade A，因為 `test.js` 以精確的 BigInt 分數重新計算，並經 `xyk.swap` 重演拋售（從被抽走的 pool 取出 `dumpY`，代價必須剛好等於抽走的 token）。OpenDeFi 的 rug pull 課（https://opendefi.dawnstudio.app/#trap-rug）每個數字都取自它。

`DawnSciOracle.bridge.drain({ locked, wrapped, minted, drained })` — 被 hack 之後的 lock-and-mint bridge。Bridge 在一條 chain 的 vault 內持有 `locked` 個真幣，另一條 chain 上則有 `wrapped` 個副本流通，每個副本理應可兌換一個幣。Hack 會鑄造 `minted` 個背後沒有鎖定任何幣的副本，及／或從 vault 取走 `drained` 個幣（兩者預設為 0）→ `lockedAfter = locked − drained`、`wrappedAfter = wrapped + minted`、`backingBefore = locked / wrapped`、`backing = lockedAfter / wrappedAfter`（每個副本背後的幣）、`redeem = min(1, backing)`（如果 vault 按比例支付所有持有人，每個副本可取回多少）、`haircut = 1 − redeem`、`shortfall = max(0, wrappedAfter − lockedAfter)`（缺少的幣）及 `unpaid = shortfall / wrappedAfter`（如果以 1:1 先到先得支付，一無所得的副本比例）（格式 `dawnsci.fn/v1`，grade `A`）。Vault 有 360,000 個幣支持 360,000 個副本，其後再鑄造 120,000 個沒有任何支持的副本 → 每個副本可兌換 0.75 個幣，欠 120,000 個幣。不合規格的輸入（`locked`、`minted`、`drained` 小於零或並非有限，`wrapped` 不大於零，`drained` 大於 `locked`，結果大得或小得無法表示）會被拒答：grade `R`、`reason: "bad-input"`、沒有數字。評為 Grade A，因為 `test.js` 以精確的 BigInt 分數重新計算，並逐個副本執行先到先得的兌換（獲全數支付的副本數目必須等於剩餘的幣）。OpenDeFi 的 bridge hack 課（https://opendefi.dawnstudio.app/#trap-bridge）每個數字都取自它。

## Oracle 規則

- 只限 Grade A：一手或定義性來源 — BIPM SI、NIST CODATA 2022、NIST SP 811 — 或由 `test.js` 重新計算的純數學。
- 來源必須是一手 host 上的 `https`（`bipm.org`、`nist.gov`；數字位參考用 `oeis.org`）。
- 量度所得的常數會顯示其 CODATA 標準不確定度；精確常數則標示「exact」。
- 任何無法評級的項目都不會有數字，只會列為 Refused（grade R）並附原因。
- 顯示的值字串必須等於其數值，而導出值（R、F、σ、eV）則由定義常數重新計算。
- 頁面上的 STATUS 必須如實說明已評級及拒答的數目（有測試）。

URL = state：`?q=<search>`、`?lang=zh`、`#c-<id>` 指向單一條目（例如 `#c-g`）。

Pages 已用 git 連接：push 到 `main` 即 deploy。

由一個人 + AI 公開建造 — Dawn Studio。
