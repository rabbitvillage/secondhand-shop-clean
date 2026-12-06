# FR：正式商店售價幣別與預設地區校正

## 摘要

正式商店與商品上架工作台統一支援 CNY『人民幣』、TWD『新台幣』與 USD『美元』，並以 TWD『新台幣』和 TW『台灣』作為預設值。新增需明確確認才能執行、可安全重跑的 Medusa『梅杜莎電商後端』資料校正工具，讓現有 DK『丹麥』網址繼續使用 USD『美元』價格，同時建立 CN『中國』與 TW『台灣』的區域及稅區基礎。

## 1. 這次改了什麼

- 商品上架工作台允許幣別改為 `cny,twd,usd`，預設幣別改為 `twd`。
- 商店前端預設地區由 `dk` 改為 `tw`。
- 正式部署模板與容器建置預設值同步改為 TW『台灣』與 TWD『新台幣』。
- 新增 `configure-sales-currencies.ts`『售價幣別校正工具』：
  - 校正商店支援幣別為 CNY『人民幣』、TWD『新台幣』、USD『美元』。
  - 以 TW『台灣』區域作為商店預設區域。
  - 建立或校正 TW『台灣』、CN『中國』與國際 USD『美元』區域。
  - 保留舊國際區域已有國家，讓 `/dk` 等既有網址繼續可用。
  - 補上不存在的 TW『台灣』、CN『中國』與 US『美國』稅區。
  - 不建立、不猜測也不修改任何商品價格。
- 新增商品上架幣別預設值的單元測試。

## 2. 為什麼要改

正式前端原本預設進入 DK『丹麥』／EUR『歐元』區域，但目前商品只有 TWD『新台幣』與 USD『美元』價格，因此 Medusa『梅杜莎電商後端』無法計算 EUR『歐元』售價，商品頁就不顯示價格。使用者已確認未來主要販售幣別為人民幣、新台幣與美元，正式預設值與資料區域需要一起校正。

## 3. 修改前的行為

- 首頁與未指定國家的網址預設導向 `/dk`。
- DK『丹麥』位於 EUR『歐元』區域。
- 商品缺少 EUR『歐元』價格時，商品頁取得的 calculated price『依地區計算後價格』為空。
- 商品上架工作台只允許 EUR『歐元』與 USD『美元』，並預設 EUR『歐元』。
- 商店資料只把 TWD『新台幣』設為支援與預設幣別，區域、稅區與部署環境仍不同步。

## 4. 修改後的行為

- 首頁預設進入 `/tw`，現有 TWD『新台幣』商品價格可正常顯示。
- `/dk` 等原有歐洲國家網址保留，但其區域幣別改為 USD『美元』，可使用商品既有 USD『美元』價格。
- `/cn` 使用獨立的 CNY『人民幣』區域；商品只有在管理者明確建立 CNY『人民幣』價格後才顯示價格。
- 商品上架工作台顯示 CNY『人民幣』、TWD『新台幣』與 USD『美元』，預設選擇 TWD『新台幣』。
- USDT『泰達幣』不作為地區計價幣別；若未來啟用，應另作付款結算方式設計。
- 資料校正工具必須設定 `CONFIRM_SALES_CURRENCY_CONFIGURATION=yes` 才能執行，避免誤觸。

## 5. 影響檔案

- `apps/backend/src/product-upload/schema.ts`
- `apps/backend/src/product-upload/__tests__/schema.unit.spec.ts`
- `apps/backend/src/migration-scripts/configure-sales-currencies.ts`
- `apps/backend/integration-tests/setup.js`
- `apps/backend/package.json`
- `apps/backend/.env.template`
- `apps/storefront/src/middleware.ts`
- `apps/storefront/.env.template`
- `deploy/Dockerfile`
- `deploy/docker-compose.production.yml`
- `deploy/.env.production.template`
- `Docs/custom-queries/vps-sales-currency-check.md`
- `Docs/FR/FR-2026-07-19-sales-currency-alignment.md`

## 6. 交易、下單、風控或資料判斷影響

- 會影響前端依地區選擇商品價格的資料判斷。
- 不會建立、修改或刪除商品價格；CNY『人民幣』價格仍由管理者逐項明確設定。
- 不會啟用付款、USDT『泰達幣』、購物車結帳或真實下單。
- 不修改商品庫存、銷售狀態、圖片、會員或圖床資料。
- 正式執行前已建立 PostgreSQL『關聯式資料庫』備份，且工具不包含資料刪除操作。

## 驗證

- 後端 4 組、共 12 項單元測試通過。
- Medusa『梅杜莎電商後端』正式建置通過，沒有型別或 lint『程式規則檢查』警告。
- Next.js『前端框架』商店前端正式建置通過。
- Docker Compose『容器編排設定』通過解析。
- 正式資料庫先備份至 `/opt/secondhand-shop/backups/pre-currency-fix-20260719-000701.dump`，SHA-256『檔案指紋』為 `<SHA256>`。
- 正式環境檔另存為 `.env.production.pre-currency-ccad8e5`，沒有覆寫既有備份。
- `ccad8e5` 後端與前端映像均在 VPS『虛擬私人伺服器』原生建置並確認為 `linux/amd64`。
- 第一次維護命令在載入腳本前發現正式映像只含編譯後 `.js` 檔案，因此沒有接觸資料庫；失敗容器與紀錄均保留。
- 改用映像內的編譯後腳本重新執行成功，商店預設區域為 TW『台灣』，支援幣別為 CNY『人民幣』、TWD『新台幣』、USD『美元』，且 TWD『新台幣』為唯一預設幣別。
- 區域核對結果：
  - TW『台灣』使用 TWD『新台幣』。
  - CN『中國』使用 CNY『人民幣』。
  - DK『丹麥』、原有歐洲國家與 US『美國』使用 USD『美元』。
- TW『台灣』、CN『中國』與 US『美國』稅區均存在；本次沒有新增稅率。
- 正式後端與前端已切換至 `ccad8e5`，兩個容器均為 healthy『健康』；上架工具與入口服務未重建且維持 healthy『健康』。
- 正式根網址回傳 307 並導向 `/tw`；健康檢查回傳 200。
- `/tw`、`/dk`、`/cn` 的指定商品頁均回傳 200：
  - `/tw` 顯示 `NT$100.00`。
  - `/dk` 顯示 `$10.00`。
  - `/cn` 因商品尚未建立 CNY『人民幣』價格而不顯示金額，沒有擅自換算或補值。
- `/tw` 首頁商品卡顯示 `NT$100.00`。
- 上架工具經私有網路取得的結構為預設 `twd`，允許幣別順序為 `cny,twd,usd`。
- 部署後後端與前端紀錄沒有 error、fatal 或 panic『錯誤、致命錯誤或崩潰』。
- 正式資料仍只有系統內建付款提供者，沒有新增外部付款或 USDT『泰達幣』提供者。
- 商品既有 TWD『新台幣』100、TWD『新台幣』100 與 USD『美元』10 三筆價格保持原樣；重複的新台幣測試價格未在本次範圍內刪除或合併。
