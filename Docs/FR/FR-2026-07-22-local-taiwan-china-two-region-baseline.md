# FR：本機資料庫歸零並重建為台灣＋中國兩區基線

日期：2026-07-22

## 1. 這次改了什麼

- 將本機開發資料庫 `secondhand_clothing_backend` 完整歸零重建，銷售區由單一 `Europe`（eur）改為**只有「台灣」（twd）與「中國」（cny）兩區**。
- 新增 `apps/backend/src/scripts/local-baseline-seed.ts`：一份只建立空店骨架、不建立任何商品的本機基線種子。
- 新增 `seed:local-baseline` 指令。
- 修正 `apps/storefront/.env.local` 的 `NEXT_PUBLIC_DEFAULT_REGION`，由範本殘留的 `dk` 改為 `tw`。
- 更新 `apps/storefront/.env.local` 的公開金鑰為重建後產生的新金鑰。

**本次只動本機資料庫。正式站 `shop.example.com` 的 VPS 資料庫完全未觸碰。**

## 2. 為什麼要改

- 本機資料庫只有 `Europe`（eur）銷售區，沒有台灣區，本機 storefront 根路徑導向 `/dk`。任何台灣結帳、新臺幣計價或台灣配送的功能，在本機無法真實開發與驗收。
- 25 件種子商品的價格只有 eur 與 usd，**twd 與 cny 各 0 筆**。單純新增台灣區會讓全部商品變成「有商品、無價格」，比原狀更不可用。
- 本機缺少 `checkout_case`、`checkout_case_event` 兩張自訂模組資料表，Telegram 協助結帳模組在本機從未 migrate 過。
- 既有的 `configure:sales-currencies` 腳本固定建立三區（台灣、中國、國際 USD），不符合「只要兩區」的需求。
- 業主指示將倉庫、訂單簿、既存訂單、庫存與商品全部歸零，改以乾淨基線重新灌入真實台灣商品。

## 3. 修改前行為

- 銷售區：`Europe` / eur / dk,fr,de,it,es,se,gb。
- 商店支援幣別：eur（預設）、usd。
- 商品 25 件、商品變體 25 筆、庫存項目 25 筆、庫存水位 25 筆、價格 55 筆（eur+usd）。
- 商品分類 4 個、出貨選項 2 個（運費 eur+usd）、庫存地點 1 個（Copenhagen, DK）。
- 購物車 4 個（皆未完成，綁在 Europe 區）、訂單 0 筆、會員 1 位。
- 缺少 `checkout_case`、`checkout_case_event`、`featured_hero` 資料表。
- storefront 根路徑導向 `/dk`。

## 4. 修改後行為

- 銷售區：**台灣**（twd / tw）與**中國**（cny / cn），沒有其他銷售區。
- 商店：「二手衣物選品店」，支援幣別 twd（預設，含稅）與 cny（含稅），預設銷售區為台灣。
- 稅務區：tw、cn。
- 庫存地點：「台灣倉庫」（臺北市, TW）1 個，**庫存為空**。
- 出貨選項 4 個，全部正確綁定配送區：
  - 台灣標準配送、台灣快速配送 → 台灣配送區 → tw，運費幣別 twd。
  - 中國標準配送、中國快速配送 → 中國配送區 → cn，運費幣別 cny。
- 商品分類 4 個（上身、外套、下身、配件），**保留分類結構但沒有任何商品**。
- 商品、商品變體、庫存項目、庫存水位、訂單、購物車皆為 **0 筆**。
- `checkout_case` 與 `checkout_case_event` 資料表已建立。
- storefront 根路徑導向 `/tw`。

## 5. 影響檔案

- `apps/backend/src/scripts/local-baseline-seed.ts`（新增）
- `apps/backend/package.json`（新增 `seed:local-baseline` 指令）
- `apps/storefront/.env.local`（未進版控；`NEXT_PUBLIC_DEFAULT_REGION` 由 `dk` 改為 `tw`，公開金鑰更新。原檔備份於同目錄 `.env.local.bak-2026-07-22`）

## 6. 設計決定與理由

- **種子放在 `src/scripts/` 而不是 `src/migration-scripts/`。** `medusa db:migrate` 會自動執行 `src/migration-scripts/` 底下的所有腳本；種子放在那裡會在每次 migrate 時被重跑。本次實測即因此踩到：`db:migrate` 依字母序執行到 `configure-checkout-fulfillment.ts` 時被其確認關卡擋下而中止，若當時補上確認變數，接著就會執行 `initial-data-seed.ts` 把歐元店重建回來。
- **重建流程使用 `medusa db:migrate --skip-scripts --execute-safe-links`。** 明確跳過自動腳本，只做結構升級與安全的連結同步。
- **沿用 Medusa 自動建立的預設物件，而不是另建一份。** Medusa 核心 migration 本來就會建立 1 個商店、1 個銷售通路、1 把公開金鑰與 1 個出貨設定檔。種子改為以 `updateStoresWorkflow` 更新既有商店，並沿用既有銷售通路與金鑰，避免產生重複物件。
- **全部操作透過 Medusa 官方 workflow 與模組服務完成**，沒有任何直接寫入資料表的原始 SQL。
- **可調數值由環境變數帶入**（店名、通路名、倉庫名與城市、出貨集名、商品分類清單、四項運費），未寫死於程式碼；未設定時使用有紀錄的本機開發預設值。
- **種子內建兩道安全關卡**：必須設定 `CONFIRM_LOCAL_BASELINE_SEED=yes`；且若偵測到任何商品或銷售區存在即拒絕執行。

## 7. 交易、下單、風控與資料判斷影響

- **正式環境：完全未觸碰。** 本次所有操作對象都是 `localhost:5432/secondhand_clothing_backend`。正式站資料庫、正式商品、正式訂單與任何遠端環境皆不受影響。
- **交易與下單：本機無任何可下單商品。** 商品為 0 筆，因此本機目前不可能建立任何訂單。原有 25 件測試商品連同其 eur/usd 價格已一併移除。
- **既有訂單：無損失。** 本機重建前訂單數為 0，沒有任何訂單資料被刪除。
- **運費：本機為開發用預設值，不是核定費率。** 台灣標準 100 / 快速 200 TWD，中國標準 25 / 快速 50 CNY。種子執行時會發出警告。正式環境的運費仍必須以 `configure:checkout-fulfillment` 明確設定。
- **幣別換算：未執行任何換算。** 舊有 eur/usd 價格沒有被換算成 twd/cny，而是隨商品一併移除。沒有任何憑空產生的價格。
- **風控：不變。** 本次沒有新增或放寬任何放行條件。USDT 收款、Telegram 報價與鏈上核對邏輯皆未修改。
- **付款提供者：本機只有 `pp_system_default`。** `pp_usdt-trc20_trc20` 未在本機註冊，兩個銷售區目前只綁到系統預設提供者。本機無法驗收 USDT 收款流程。

## 8. 驗證

- 重建前已完整備份：`~/Projects/網頁構築-backup-2026-07-22/db/secondhand_clothing_backend-2026-07-22.dump`（436K，`pg_restore -l` 列出 1030 個物件，備份可讀）。
- 資料庫查核：銷售區為「中國 | cny | cn」與「台灣 | twd | tw」兩筆，無第三區。
- 商店幣別為 twd（預設）與 cny，商店預設銷售區為「台灣」。
- 營運資料查核：商品 0、訂單 0、購物車 0、庫存項目 0；出貨選項 4、商品分類 4、庫存地點 1。
- 運送選項綁定查核：台灣標準／快速配送 → 台灣配送 → tw；中國標準／快速配送 → 中國配送 → cn。運費幣別只有 twd 與 cny，無 eur 或 usd 殘留。
- `checkout_case` 與 `checkout_case_event` 資料表存在。
- 後端 `GET /store/regions` 以新公開金鑰查詢，回傳「中國 | cny | cn」與「台灣 | twd | tw」。
- 四個服務全部就緒並回應 200：`/tw` 0.107s、`/cn` 0.093s、`/tw/store` 0.605s、`:9000/health` 0.006s、`:8100/` 0.003s、`:7114/guide` 0.003s。
- storefront 根路徑導向由 `/dk` 修正為 `/tw`，頁面標題為「二手衣物選品店」。

## 9. 未處理事項

- **管理員帳號尚未建立。** 重建後 Medusa Admin 沒有任何可登入的使用者。建立管理員需要設定密碼，屬於必須由業主本人執行的操作，未代為執行。指令見下節。
- **`featured_hero` 資料表仍不存在。** 原因不是 migration 失敗，而是 `featured-hero` 模組**根本沒有註冊在 `medusa-config.ts`**（該檔只註冊 `trc20-payment` 與 `checkout-case`），且其 `migrations/` 目錄為空。專案中存在 `src/api/admin/featured-hero/` 路由與 `src/modules/featured-hero/models`，但模組未接上。這是重建前就存在的不一致，本次未修復。
- **`initial-data-seed.ts` 與 `test-clothing-products-seed.ts` 仍會建立歐元資料。** 兩者未修改。若日後誤執行 `pnpm backend:seed`，會把 Europe/eur 店重新建回來。
- **本機未註冊 USDT 付款提供者**，USDT 收款流程無法在本機驗收。
- 未在本機建立任何商品；後續應以上架工具灌入真實台灣商品與新臺幣價格。

## 10. 業主需自行執行的指令

建立 Medusa Admin 管理員帳號（請自行決定電子信箱與密碼）：

```bash
cd <PROJECT_ROOT>/apps/backend && pnpm medusa user -e 你的信箱 -p 你的密碼
```

重跑本機基線種子（僅限空資料庫）：

```bash
cd <PROJECT_ROOT>/apps/backend && CONFIRM_LOCAL_BASELINE_SEED=yes pnpm seed:local-baseline
```

還原到重建前的資料庫狀態：

```bash
pg_restore -d postgres://localhost:5432/secondhand_clothing_backend -c ~/Projects/網頁構築-backup-2026-07-22/db/secondhand_clothing_backend-2026-07-22.dump
```
