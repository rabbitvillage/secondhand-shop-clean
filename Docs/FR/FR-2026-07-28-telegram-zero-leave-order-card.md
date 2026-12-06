# FR：Telegram 零離開交互——完整訂單卡、待辦清單與訂單完成機制

## 1. 這次改了什麼

- 新增 `checkout/order-card.ts`（唯讀組字，純函式可測）：
  - **店主完整訂單卡**：訂單編號＋案件編號、狀態、商品清單、商品金額／配送費／USDT 應付、收件人與地址、物流（承運商／追蹤碼）、**帶好編號可直接複製的下一步指令**。
  - **待辦清單**：`/pending` 列出所有還需要店主動作的案件（等待連結／商量中／待報價／待付款／鏈上核對中／已收款待出貨／已出貨待結案），每件附下一步指令；超過 10 件註明僅顯示前 10。
  - 下一步提示依狀態機給模板：待報價→`/setquote`、待付款→`/paid`、已收款→`/ship`、已出貨→`/done`。
- Telegram webhook 路由（`api/hooks/telegram/route.ts`）：
  - `/setquote`、`/paid`、`/ship`、`/cancel` 與新指令執行成功後，店主回覆從「案件 X 已更新。」升級為**重新讀取後的完整訂單卡**（組卡失敗時退回簡短訊息，不影響已完成的狀態變更）。
  - `/quote` 店主版升級為完整訂單卡；**買家仍只看金額與物流摘要**，不多揭露收件資訊。
  - 新增 `/pending`（唯讀）與 `/done`（結案）。`/help` 同步更新。
- 新增 `checkout/medusa-order-complete.ts`：**訂單完成機制**。呼叫 Medusa `completeOrderWorkflow` 把正式訂單標為 completed，冪等（工作流程失敗但訂單已完成視為成功）。`/done` 走既有共用鎖與狀態機（`shipped → completed`，該轉換原本就預留），寫入 `order_completed` 事件（`completion_source: telegram_owner_command`），並通知買家結案。
- 單元測試：`order-card.unit.spec.ts`（卡片完整資料／退化／物流與 /done 提示／USDT、各狀態下一步、待辦清單空與上限、查詢失敗退化）、`medusa-order-complete.unit.spec.ts`（orderIds 輸入、冪等、錯誤傳遞、補救查詢失敗保留原錯）。

## 2. 為什麼要改

- 業主指出：收款與發貨流程需要大量跨介面核對訂單編號與商品狀態。目標是**零離開 Telegram**：每個動作後資訊主動送到眼前，下一步指令帶好編號直接複製。
- 訂單完成回報是業主新需求：目前由店主人工確認買家收貨後觸發；**未來接物流時，物流端回呼可直接改呼叫 `completeMedusaOrder()`，觸發來源可替換、核心機制不變**——這是把機制與觸發分離的原因。

## 3. 修改前的行為

- 指令成功只回「案件 X 已更新。」；店主要知道商品、金額、地址、狀態得去後台或翻對話。
- 沒有待辦總覽；漏單只能靠記憶。
- 案件狀態機有 `shipped → completed` 轉換但沒有任何觸發入口；Medusa 訂單永遠停在未完成。

## 4. 修改後的行為

- 每個指令回覆完整訂單卡；`/pending` 一則訊息總覽全部待辦與下一步。
- `/done` 把案件與 Medusa 訂單一起標完成，買家收到結案通知。
- 買家視角不變（金額摘要），隱私邊界維持。

## 5. 影響的檔案

- `apps/backend/src/checkout/order-card.ts`（新增）
- `apps/backend/src/checkout/medusa-order-complete.ts`（新增）
- `apps/backend/src/api/hooks/telegram/route.ts`
- `apps/backend/src/checkout/__tests__/order-card.unit.spec.ts`（新增）
- `apps/backend/src/checkout/__tests__/medusa-order-complete.unit.spec.ts`（新增）
- `apps/launcher/public/guide.html`（04 章新增第 07 站 /done 與零離開說明；09 章任務表補 /done、/pending）

## 6. 交易、下單、風控或資料判斷影響

- 收款紅線不變：`/paid` 仍走人工核實＋既有加固；訂單卡是唯讀組字，不新增任何自動放款或自動出貨。
- `/done` 是新的狀態變更入口，受共用鎖、狀態機（僅 `shipped` 可入）與店主身分驗證保護；冪等設計避免重複執行造成錯誤。
- 完整訂單卡含買家收件資訊，只發給店主聊天；買家查詢維持摘要，不揭露他人資料。

## 驗證

- [x] `tsc --noEmit` 0 錯誤；單元測試 25 套件 120 項全過（本次新增 2 套件 16 項）。
- [ ] 正式站實測需部署後走一筆真實案件（/pending → 卡片 → /done）驗收；本機無 Telegram webhook 設定。
