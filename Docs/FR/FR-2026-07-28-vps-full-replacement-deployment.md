# FR：VPS 全面取代性部署（933ef11）

## 摘要

依業主明確指示，將本機 `933ef11` 全環境取代性部署到正式站 `shop.example.com`，**包含以本機資料庫完全取代正式資料庫**。正式站原有 29 件商品、1 筆訂單、1 個管理員帳號、3 個地區與 4 個舊分類，全部由本機兩區基線（1 件測試商品、0 訂單、2 地區、5 個示範寄售商店分類）取代。舊資料庫與舊 release 原地保留，可即時回退。

## 1. 這次改了什麼

- 正式站三個應用由 `16a994d`（上架工具為 `09bc595`）升級到 `933ef11`，共 18 個 commit 的差距。
- 正式資料庫由 `secondhand_clothing_clean_314e569` 切換為新建的 `secondhand_clothing_clean_933ef11`，內容為本機資料庫的邏輯備份。
- `shared/.env.production` 更新五個欄位：
  - `APP_VERSION`：`16a994d` → `933ef11`
  - `POSTGRES_DB`：`secondhand_clothing_clean_314e569` → `secondhand_clothing_clean_933ef11`
  - `MEDUSA_PUBLISHABLE_KEY`：換成本機資料庫內的 publishable key『可公開金鑰』
  - `PRODUCT_UPLOAD_STOCK_LOCATION_NAME`：`Local Clothing Stock` → `台灣倉庫`
  - `PRODUCT_UPLOAD_CURRENCIES`：`cny,twd,usd` → `cny,twd`
- 未新增任何機密欄位；其餘 26 個欄位（含 LSKY、Telegram、TRC20、JWT、COOKIE）全部沿用既有值。

## 2. 為什麼要改

- 業主指示做「全新全面的取代性部署」，並在明確告知正式站商品、會員、訂單會全數消失後，仍選擇「完全取代，含資料庫」。
- 正式站資料庫的地區設定與 storefront 的 `NEXT_PUBLIC_DEFAULT_REGION=tw` 長期不一致，是 HANDOFF 記載「商品列表空白」營運阻塞的成因之一。本機兩區基線是已驗證過的正確環境。
- `MEDUSA_PUBLISHABLE_KEY` 必須跟著資料庫換：該金鑰存在 `api_key` 資料表，換庫後舊金鑰不存在，若不同步更新，店面前端呼叫 Store API 會全面 401。此金鑰同時是 storefront 映像的建置參數，因此必須在建置**之前**更新。
- `PRODUCT_UPLOAD_STOCK_LOCATION_NAME` 與 `PRODUCT_UPLOAD_CURRENCIES` 必須對齊新資料庫的實際庫存地點名稱與商店幣別，否則上架工具找不到庫存地點、或產生沒有對應地區的幣別價格。

## 3. 修改前的行為

- 正式站執行 `16a994d`，資料庫 `secondhand_clothing_clean_314e569`：29 件商品、1 筆訂單、1 位會員、1 個管理員、3 個地區（台灣 twd／中國 cny／國際 usd）、4 個舊分類（上身／下身／外套／配件）。
- 前台品牌文案為改版前版本，沒有示範寄售商店語意統一改版、結帳案件加固、活字地址與 2026-07-23 前台 UI 修正。
- 上架工具版本落後於後端與店面（`09bc595`）。

## 4. 修改後的行為

- 三個應用統一為 `933ef11`，映像皆為 `linux/amd64`，在 VPS 原生建置。
- 正式資料庫為 `secondhand_clothing_clean_933ef11`：1 件測試商品、0 筆訂單、1 位會員（`member@example.com`）、**0 個管理員**、2 個地區（台灣 twd／中國 cny）、5 個示範寄售商店分類（內褲／其他／居家服／胸罩內衣／襪子）、4 個出貨選項。
- 前台品牌為「示範寄售商店」，`/tw` 地區頁正常回應，商品以 NT$680 正確顯示。
- 舊資料庫 `secondhand_clothing_clean_314e569` 與更舊的 `secondhand_clothing` 未被刪除，仍在同一個 PostgreSQL 實例中。

## 5. 影響的檔案

本次沒有修改任何版控中的程式碼檔案。異動範圍在 VPS：

- `/opt/secondhand-shop/releases/933ef11/`：新增，內容為 `git archive HEAD` 的乾淨原始碼（18MB，不含 node_modules、.next、.medusa、dist、.env）。
- `/opt/secondhand-shop/shared/.env.production`：更新五個欄位；異動前備份為 `.env.production.before-933ef11.bak`。
- `/opt/secondhand-shop/backups/pre-full-replace-REAL-20260728-183118.dump`：正式資料庫覆蓋前備份（465KB、1048 個物件）。
- `/opt/secondhand-shop/backups/local-933ef11.dump`：本機來源備份（418KB、1034 個物件）。
- `/opt/secondhand-shop/backups/env-pre-full-replace-20260728-182827`：環境設定備份。
- 新增本 FR 與 HANDOFF 更新（版控中）。

## 6. 交易、下單、風控或資料判斷影響

- **訂單資料：有影響且不可自動回復。** 正式站原有的 1 筆訂單已不在使用中的資料庫內。該筆訂單仍完整保存在 `pre-full-replace-REAL-20260728-183118.dump` 與原資料庫 `secondhand_clothing_clean_314e569` 中，可由備份還原，但目前線上系統查不到。
- **商品資料：有影響。** 29 件正式商品已不在使用中的資料庫內，同樣保留在備份與舊資料庫中。
- **管理權限：有影響。** 新資料庫沒有管理員帳號，目前無人能登入 `shop.example.com/app`。需由業主自行以 `medusa user` 指令建立（需設定密碼，不由代理人處理）。
- 付款與下單：邏輯未變更。USDT 仍為候選＋人工審查，不自動放款。本次未執行 `configure:sales-currencies`、`configure:checkout-fulfillment` 或 `configure:telegram-webhook`。
- 風控：未新增或移除任何風控邏輯。
- 資料判斷：健康檢查與 HTTP 狀態碼只證明服務可連線，不能當作商品、庫存、價格、訂單或付款正確性的依據。

## 驗證

- [x] 三個映像皆為 `linux/amd64`，建置日誌零錯誤。
- [x] 六個容器全部 healthy；入口同時加入 `secondhand-shop-private` 與 `nginx-proxy-manager_default`。
- [x] 後端實際連線資料庫為 `secondhand_clothing_clean_933ef11`。
- [x] 資料庫結構升級以 `--skip-links --skip-scripts` 完成，`checkout_case` 模組已是最新。
- [x] 還原後筆數與本機來源完全一致（商品 1、訂單 0、會員 1、管理員 0、金鑰 1、地區 2、分類 5、出貨選項 4）。
- [x] 資料庫內 publishable key 與 `.env.production` 設定值一致。
- [x] 公開路由：`/health` 200、`/tw` 200、`/app` 200、`/upload-tool/` 200、`/product-upload/schema` 404。
- [x] 前台品牌為「示範寄售商店」，商店頁顯示測試商品 NT$680。
- [ ] 正式站管理員帳號尚未建立，管理介面未實際登入驗證。
- [ ] 未以真實圖床權杖執行圖片上傳驗收。
- [ ] 未執行結帳、付款或出貨的端到端驗收。

## 回退方式

若需回到部署前狀態：

1. 還原 `.env.production`：`cp /opt/secondhand-shop/shared/.env.production.before-933ef11.bak /opt/secondhand-shop/shared/.env.production`
2. 從舊 release 目錄啟動：`cd /opt/secondhand-shop/releases/16a994d/deploy && docker compose --env-file /opt/secondhand-shop/shared/.env.production -f docker-compose.production.yml up -d`

舊資料庫 `secondhand_clothing_clean_314e569` 未被刪除，環境設定還原後即自動接回，不需要另外做資料還原。
