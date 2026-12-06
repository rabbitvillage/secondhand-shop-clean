# FR：移除未驗證的臺灣地址對話式引導工作線

日期：2026-07-22

## 1. 這次改了什麼

- 移除工作區中未提交的「Agent Elements 臺灣地址對話式引導」整條工作線，把 storefront『店面前端』結帳地址還原到 `HEAD`『目前提交點』的狀態。
- 還原 8 個已追蹤檔案，刪除 3 個未追蹤路徑（含 4 個新元件、1 個測試與 1 份 FR）。
- 保留同期並行、已通過驗證的「業主操作手冊」工作線（launcher『本機服務台』與 guide『手冊』相關檔案），不受影響。
- 移除前已建立完整備份，作業可還原。

## 2. 為什麼要改

- 專案擁有者無法確認這批程式碼的來源與意圖，明確要求移除。
- 它與 `HANDOFF.md` 當時的 Out of scope『不在範圍內』條款直接衝突：交接文件寫明「不碰 `address-question-tool` 使用者資料夾」，但同一天另有 FR 在描述如何實作該資料夾，兩份文件互相矛盾。
- 該工作線自身的 FR 承認驗證未完成：「完整 TypeScript 型別檢查與 Next.js 開發伺服器都在讀取本機 Documents 內的相依檔時被 macOS File Provider『檔案提供者』卡住，因此不列為通過」。也就是這批改動從未通過型別檢查，也從未在真實開發伺服器上跑起來。
- 兩條工作線混在同一個未提交的工作區，無法乾淨提交任何一條；移除後業主操作手冊才能獨立驗證與提交。

## 3. 修改前行為

- 結帳配送地址為氣泡式一次一題引導：六都優先，再依方位／生活圈縮小，最後選行政區並自動帶入三碼郵遞區號。
- 支援貼上完整地址自動拆解欄位。
- 會依建立時間分頁讀取會員訂單，找出最近一筆已送達訂單的配送地址作為「上次送達位置」捷徑。
- 若執行環境提供 `x-vercel-ip-city`『託管環境附加的城市標頭』，用於粗略排序候選縣市。
- `submit-button`『送出按鈕』新增 `disabled`『停用』參數，地址未完成時擋住前往配送方式。
- `tailwind.config.js` 新增 `question-in`『問題進場』動畫。
- `package.json` 新增 `test`『測試』指令指向 `tests/*.test.mjs`。

## 4. 修改後行為

- 結帳配送地址回到目前提交點、也就是正式站實際部署中的標準表單：已儲存地址下拉選單，加上姓名、地址、郵遞區號、城市、國家、縣市、電子信箱與電話欄位。
- 不再讀取會員歷史訂單來推導「上次送達位置」。
- 不再讀取任何請求標頭做地理推測。
- 標準表單欄位保有原生 `autocomplete`『瀏覽器自動填入』屬性，行動裝置系統級地址自動填入維持可用。
- storefront 不再有 `test` 指令（還原為原本沒有測試腳本的狀態）。

## 5. 影響檔案

還原至 `HEAD` 的已追蹤檔案：

- `apps/storefront/src/app/[countryCode]/(checkout)/checkout/page.tsx`
- `apps/storefront/src/lib/data/orders.ts`
- `apps/storefront/src/modules/checkout/components/addresses/index.tsx`
- `apps/storefront/src/modules/checkout/components/shipping-address/index.tsx`
- `apps/storefront/src/modules/checkout/components/submit-button/index.tsx`
- `apps/storefront/src/modules/checkout/templates/checkout-form/index.tsx`
- `apps/storefront/tailwind.config.js`
- `apps/storefront/package.json`

刪除的未追蹤路徑：

- `apps/storefront/src/modules/checkout/components/address-question-tool/`（`question-tool.tsx`、`question-prompt.tsx`、`taiwan-address-data.ts`、`taiwan-address-guide.tsx`）
- `apps/storefront/tests/`（`taiwan-address-data.test.mjs`）
- `Docs/FR/FR-2026-07-22-agent-elements-taiwan-address-guide.md`

未受影響（另一條工作線，保留）：

- `apps/launcher/server.mjs`、`package.json`、`public/index.html`、`public/styles.css`、`tests/server.test.mjs`
- `apps/launcher/public/guide.html`、`guide.css`、`guide.js`
- `Docs/FR/FR-2026-07-22-owner-workflow-wiki.md`
- `Docs/custom-queries/owner-workflow-wiki-check.md`

## 6. 備份位置

```text
<BACKUP_DIR>/
  tracked-changes.patch          移除前所有已追蹤檔案的完整差異（1304 行）
  git-status.txt                 移除前的工作區狀態
  untracked/address-question-tool/   4 個元件原始碼
  untracked/storefront-tests/        地址資料測試
  untracked/FR-2026-07-22-agent-elements-taiwan-address-guide.md
```

還原方式：把 `untracked/` 內容複製回原位，再對 patch 執行 `git apply`。注意該 patch 同時含有業主操作手冊那條線的差異，套用前需先篩選。

## 7. 交易、下單、風控與資料判斷影響

- **交易與下單：無風險，方向是回到已驗證狀態。** 這次是還原到目前提交點，也就是正式站 `shop.example.com` 實際部署中的結帳行為。沒有引入任何未驗證的下單路徑。
- **銷售區與運費：不變。** 臺灣銷售區切換、新臺幣計價與臺灣國內配送規則都由後端既有邏輯決定，本次未觸及。
- **風控：不變，且移除了一個未驗證的前端放行條件。** 被移除的 `disabled`『停用』判斷原本由前端地址完成度控制；後端地址與區域驗證一直是最終判斷，不受影響。
- **資料判斷：移除了兩項推測來源。** 不再由本機資料表推導郵遞區號，不再解析貼上的地址字串，也不再從請求標頭猜測縣市。地址欄位回到完全由使用者輸入。
- **會員訂單：回到唯讀且範圍更小。** 被移除的 `retrieveLastDeliveredAddress`『讀取最近一筆已送達地址』會分頁掃描會員訂單；移除後結帳頁不再讀取歷史訂單。原本就沒有寫入行為，本次也沒有修改任何訂單資料。
- **正式站：未部署、未受影響。** 本次只動本機工作區的未提交內容，沒有建置、沒有推送、沒有部署。

## 8. 驗證

- `git status --short` 確認工作區只剩業主操作手冊那條線的 6 個已追蹤修改與 5 個未追蹤新增。
- 全域搜尋 `address-question-tool`、`TaiwanCity`、`retrieveLastDeliveredAddress`、`detectedTaiwanCity`、`question-in` 於 `apps/storefront/src`、`tailwind.config.js` 與 `package.json`，確認無殘留引用。
- `pnpm --dir apps/launcher test` 4 項測試全數通過。
- `pnpm --dir apps/launcher build` 通過。
- 本機服務台 `http://127.0.0.1:7114/guide` 回應 HTTP 200。
- 後端 `http://127.0.0.1:9000/health` 回應 HTTP 200。
- storefront 開發伺服器在移除前後皆無法回應（詳見下節），不是本次改動造成。

## 9. 本次一併查清的環境問題

- **專案位於 iCloud Drive 同步範圍內。** `<雲端同步資料夾>/<PROJECT_ROOT>` 存在，代表「桌面與文件」同步已開啟，整個 1.2GB 工作區（含 `node_modules`『相依套件目錄』）都在 File Provider『檔案提供者』的攔截路徑上。這是先前 FR 記錄的型別檢查與開發伺服器卡住的根本原因，也是本次 storefront 連線 90 秒無回應的最可能原因。目前 `node_modules` 內未發現 `.icloud` 佔位檔，檔案仍在本機，但每次讀取仍需經過同步層。
- **`pnpm local:dev` 的重複工作區阻塞已消失。** `apps/storefront/.next/standalone/apps/storefront/package.json` 目前不存在，`HANDOFF.md` 中該條阻塞已過期。
- **`apps/launcher` 與 `apps/uploader` 沒有 `node_modules` 不是問題。** 兩者的 `dependencies`『相依套件』與 `devDependencies`『開發相依套件』皆為空。

## 10. 未處理事項

- 未搬移專案離開 iCloud 同步範圍；此操作會變更專案路徑並影響既有終端機工作階段，需另行取得授權。
- 未重啟 storefront 開發伺服器；該程序仍在監聽 8000 埠，屬於執行中服務，未在未授權情況下終止。
- 未提交任何內容；業主操作手冊工作線仍為未提交狀態，等待明確授權。
