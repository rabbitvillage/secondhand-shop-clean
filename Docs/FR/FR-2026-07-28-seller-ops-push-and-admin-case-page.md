# FR：賣家管理推播與獨立後台案件管理頁

## 1. 這次改了什麼

- 新增 `checkout/owner-notification.ts`：店主推播模組。`notifyOwnerSafely()` 吞掉所有錯誤並回報結果（未設定／發送失敗），確保推播永遠不會反過來弄壞主流程；內容組字為純函式可測。
- **訂單成立推播**（`link-order` 路由）：案件綁定正式訂單成功後，推完整訂單卡給店主——**不限買家是否使用 Telegram**，補上「買家全程沒碰 TG 就漏單」的缺口。買家原有的訂單編號通知不變。
- **USDT 候選推播**（`claim` 路由）：買家提交交易雜湊後，推「待核對」通知給店主，含雜湊、紅線警語（僅為宣稱，鏈上核對通過前不可放款、不可出貨）與完整訂單卡。
- **後台案件路由支援結案**：admin `POST /admin/checkout-cases/:id` 收到 `status: "completed"` 時連動 `completeMedusaOrder()`（與 TG `/done` 同一機制），未連結訂單則拒絕。
- **獨立後台頁「案件管理」**（`src/admin/routes/checkout-cases/page.tsx`，Medusa Admin 自訂路由，側欄新增入口）：
  - 清單：待辦優先排序、待辦／全部切換、訂單編號、狀態徽章、金額、配送費、物流、更新時間。
  - 詳情：金額全貌、買家雜湊（標注僅為宣稱）、買家 Telegram、事件紀錄時間軸（中文事件名）。
  - 動作依狀態機顯示：報價（金額＋幣別）、確認收款（附紅線確認框）、出貨（承運商＋追蹤碼）、標記完成（等同 /done）、取消（確認框）。全部走既有加固 admin 路由，與 TG 指令共用同一套鎖、狀態機與付款／出貨／取消／完成同步。
- 單元測試 `owner-notification.unit.spec.ts`（未設定不發送、成功、失敗吞錯、兩種通知內容）。

## 2. 為什麼要改

- 業主指認缺口：先前的零離開改造是「拉取式」（要自己 /pending 查），訂單成立與 USDT 候選這兩個關鍵時刻沒有主動推播；且買家不走 TG 的訂單完全無感。
- 業主要求以「方便賣家管理」為出發點，必要時補獨立後台頁：HANDOFF 既有缺口「後台有案件介面，但沒有完整操作畫面」正是此項；頁面直接使用既有加固路由，不另開後門。

## 3. 修改前的行為

- 訂單成立只通知買家；USDT 雜湊送出誰都不通知；店主要 /pending 或翻後台才知道有事。
- 後台只有案件 API，沒有操作畫面；admin 路由不支援 completed（後台無法結案）。

## 4. 修改後的行為

- 兩個關鍵時刻主動推店主完整訂單卡；TG 掛掉時主流程照常成功。
- 後台側欄多「案件管理」頁，報價→收款→出貨→結案→取消一頁完成，事件紀錄可回查；TG 與後台看到、動到的都是同一份真相。

## 5. 影響的檔案

- `apps/backend/src/checkout/owner-notification.ts`（新增）
- `apps/backend/src/api/store/checkout-cases/link-order/route.ts`
- `apps/backend/src/api/store/checkout-cases/[id]/claim/route.ts`
- `apps/backend/src/api/admin/checkout-cases/[id]/route.ts`
- `apps/backend/src/admin/routes/checkout-cases/page.tsx`（新增）
- `apps/backend/src/checkout/__tests__/owner-notification.unit.spec.ts`（新增）
- `apps/launcher/public/guide.html`（04 章推播與案件頁、09 章側欄導覽與任務表）
- `apps/launcher/tests/server.test.mjs`（新增斷言）

## 6. 交易、下單、風控或資料判斷影響

- 推播是唯讀組字＋旁路發送：訂單建立與付款候選寫入在 Telegram 不可用時**必須照常成功**（已以 try/catch 與 notifyOwnerSafely 雙層保護）。
- USDT 推播明文標注「僅為宣稱」；不改變人工審查、不自動放款的既有安全線。
- 後台頁不新增任何繞過路徑：所有動作走既有 admin 路由的鎖、狀態機與同步邏輯；「確認收款」與「標記完成」都有確認框與紅線文案。
- 後台結案與 TG /done 共用 completeMedusaOrder，冪等。

## 驗證

- [x] `tsc --noEmit` 0 錯誤；單元測試 26 套件 125 項全過（新增 5 項）。
- [x] `pnpm build` 後端＋admin bundle（含新頁面）建置成功。
- [x] launcher 測試 4/4（含新斷言）。
- [ ] 正式站需部署後實測：下一筆訂單成立推播、USDT 候選推播、後台案件頁實際操作一輪。
