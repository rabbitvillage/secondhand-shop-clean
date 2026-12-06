# FR: 後端出貨狀態同步到會員訂單頁

## Summary

將 Medusa 後台履約、Telegram 出貨指令與結帳案件的出貨狀態統一回寫正式配送紀錄，並取消會員訂單查詢的持久快取，讓前端顯示最新狀態。

## 1. What changed

- 新增 Medusa 訂單履約與配送同步器。
- 已有履約但尚未配送時建立正式配送；尚無履約時先建立履約，再標記配送。
- 監聽 Medusa 後台建立履約事件，自動完成此商店使用的人工配送步驟。
- Telegram `/ship` 與後台案件設為已出貨時，先同步 Medusa，成功後才更新案件。
- 新增受確認旗標保護的單筆訂單出貨修復腳本。
- 會員訂單詳情與訂單列表改為不使用持久快取。

## 2. Why it changed

前端訂單狀態來自 Medusa 的正式 `fulfillment_status`。原本後台只建立履約或只更新結帳案件，沒有寫入 `shipped_at`，前端又可能讀到舊快取，因此持續顯示尚未出貨。

## 3. Previous behavior

Medusa 後台建立人工履約後，履約存在但沒有配送時間；Telegram 與案件後台的已出貨狀態也沒有建立 Medusa 配送。會員頁即使重新整理仍可能取得快取中的舊訂單。

## 4. New behavior

人工履約建立後會自動建立正式配送，Medusa 訂單會回傳已出貨。Telegram 與案件後台共用相同同步器；重複執行會辨識已配送履約，不重複建立配送。會員頁重新整理時直接取得最新訂單狀態。

這項修訂只代表商品已交付承運流程，不會自動標示送達或完成訂單。

## 5. Files affected

- `apps/backend/src/checkout/medusa-fulfillment-sync.ts`
- `apps/backend/src/subscribers/auto-ship-manual-fulfillment.ts`
- `apps/backend/src/migration-scripts/reconcile-order-shipment.ts`
- `apps/backend/src/api/hooks/telegram/route.ts`
- `apps/backend/src/api/admin/checkout-cases/[id]/route.ts`
- `apps/storefront/src/lib/data/orders.ts`

## 6. Trading / order / risk / data impact

會改變真實訂單履約與配送狀態。只有明確的後台履約建立、店主 Telegram 出貨指令、案件狀態設為已出貨或受確認旗標保護的單筆修復，才會建立配送。已出貨履約會直接略過，取消履約會拒絕處理。不會自動標示送達、完成訂單、退款或修改付款。

## Verification

- 後端單元測試 13 組、共 44 項通過；新增情境涵蓋既有履約建立配送、已配送略過及取消履約後重新建立。
- 後端正式建置通過。
- 前端 TypeScript 型別檢查與正式建置通過。
- 部署前資料庫備份：`/opt/secondhand-shop/backups/20260719-16a994d-predeploy/postgres.dump`。
- 正式環境已部署版本 `16a994d`；後端、前端與閘道健康檢查通過，`/health` 與 `/tw` 均回傳 HTTP 200。
- 單筆訂單 `<ORDER_ID>` 已執行受限修復；既有履約 `<FULFILLMENT_ID>` 寫入 `shipped_at=2026-07-18 23:25:49.779+00`，來源標示為 `shipment-reconciliation`。
- 對應結帳案件 `01KXVD4QGWF4FA9HANFBSWXFSB` 已同步為 `shipped`，事件紀錄為 `medusa_fulfillment_shipped`。
- 正式會員訂單詳情頁重新載入後，已實頁確認顯示「訂單狀態：配送中」與「付款狀態：已付款」，不再顯示「尚未出貨」。
