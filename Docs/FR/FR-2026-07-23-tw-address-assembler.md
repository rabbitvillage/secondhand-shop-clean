# FR：活字地址 — 台灣收件地址組裝器

日期：2026-07-23

## 1. 這次改了什麼

- 台灣結帳（/tw/checkout）的配送地址步驟改為「活字地址」組裝器：一行由可點選 token『地址片段』組成的地址列（縣市／行政區／郵遞區號／街道門牌），下方選盤純點選完成縣市與行政區，郵遞區號永遠自動推導，鍵盤只保留給街道門牌一欄。
- 回購客零點擊：伺服器端依「購物車既有地址 → 最近一筆訂單地址 → 已儲存地址」優先序預填，進頁即組裝完成，確認後一鍵繼續。
- 貼上整理：一鍵讀取剪貼簿並以嚴格解析拆成結構化欄位；縣市、行政區、門牌任一缺漏即誠實告知，不猜測。
- 街道欄配「路街段巷弄號樓之」單位快捷鍵，減少中文輸入法切換；行政區點選的同一手勢內自動聚焦街道欄（`flushSync`『同步刷新渲染』，符合 iOS 手勢鏈內喚起鍵盤的限制）。
- 傳統表單保留為逃生口（含原生 `autocomplete`『瀏覽器自動填入』屬性），可雙向切換，偏好記在 `localStorage`『瀏覽器本機儲存』。
- 新增 `setAddresses` 伺服器端驗證：必填欄位非空檢查＋台灣件郵遞區號與縣市行政區一致性檢查。
- 中國區（/cn）與其他地區不受影響，維持傳統表單。

## 2. 為什麼要改

業主定義的終極需求：超高互動、盡量不用鍵盤的收件地址體驗；首購要驚豔、回購要自動帶入上次地址。傳統表單要求使用者同時面對縣市／行政區／郵遞區號／國別多個欄位；新流程把「使用者本來就不該做的事」（查郵遞區號、打縣市名）全部收走，首購只剩 3 次點擊＋一段短打字，回購 1 次點擊。

## 3. 修改前行為

- 配送地址為兩欄式傳統表單：名字、姓氏、地址、公司、郵遞區號、城市、國家、縣市、電子信箱、電話全部同時出現。
- 郵遞區號、縣市、行政區都需使用者自行輸入。
- 無貼上解析、無上次地址預填（已儲存地址僅有下拉選單）。
- `setAddresses` 對地址欄位除 `country_code` 外零驗證。
- 地址摘要頁只顯示郵遞區號與城市，不顯示縣市。

## 4. 修改後行為

- `/tw/checkout` 預設進入組裝器；首購路徑：縣市（六都大卡＋16 縣市緊湊格，一屏全展開）→ 行政區（六都以方位分節、其他縣市依郵遞區號排序）→ 郵遞區號自動蓋章＋街道欄同手勢聚焦 → 打字 → 送出。
- 回購路徑：進頁即見組好的地址列與已預填收件人，繼續按鈕立即可按；任一 token 可點回該層修改，換縣市只清行政區與郵遞區號、街道保留。
- 收件人（姓名／電話／信箱）預設沿用會員資料，摘要卡展開才能改。
- 帳單地址在組裝器模式固定等於配送地址，不渲染帳單表單。
- 送出仍走既有 `setAddresses` server action『伺服器端動作』，欄位映射：`province`=縣市、`city`=行政區、`postal_code`=三碼、`address_1`=街道門牌含樓層、`country_code=tw`。
- 三特殊投遞區（釣魚臺列嶼、東沙、南沙）標示暫不配送且不可選。

## 5. 影響檔案

新增：

- `apps/storefront/src/modules/checkout/components/tw-address-assembler/index.tsx` — 組裝器本體。
- `apps/storefront/src/modules/checkout/components/tw-address-assembler/taiwan-address-data.ts` — 縣市／行政區／郵遞區號資料層與解析器（見第 6 節來源揭露）。
- `apps/storefront/tests/taiwan-address-data.test.mjs` — 5 項資料與解析測試。
- `apps/backend/src/scripts/local-test-product.ts` — 本機結帳測試商品（TWD 680／CNY 155，單件庫存，`CONFIRM_LOCAL_TEST_PRODUCT=yes` 關卡）。

修改：

- `apps/storefront/src/modules/checkout/components/shipping-address/index.tsx` — 模式分支與切換、模式回報。
- `apps/storefront/src/modules/checkout/components/addresses/index.tsx` — 完成度閘門、組裝器模式下不渲染帳單表單、摘要頁顯示縣市。
- `apps/storefront/src/modules/checkout/components/submit-button/index.tsx` — 新增 `disabled` 參數。
- `apps/storefront/src/modules/checkout/templates/checkout-form/index.tsx`、`apps/storefront/src/app/[countryCode]/(checkout)/checkout/page.tsx` — 傳遞上次訂單地址。
- `apps/storefront/src/lib/data/orders.ts` — 新增 `retrieveLastShippingAddress`（唯讀，查詢失敗回 null）。
- `apps/storefront/src/lib/data/cart.ts` — `setAddresses` 伺服器端驗證。
- `apps/storefront/tailwind.config.js` — `tw-token`／`tw-stamp`／`tw-panel` 三組 transform/opacity 動畫。
- `apps/storefront/package.json` — `test` 指令。
- `apps/backend/package.json` — 無（測試商品腳本以 `medusa exec` 呼叫）。

## 6. 資料與設計來源揭露

- `taiwan-address-data.ts` 與測試檔**重用自 2026-07-22 被移除工作線的備份**（`~/Projects/網頁構築-backup-2026-07-22/untracked/`）。重用範圍僅限零依賴的純資料與純函式：22 縣市、371 筆行政區（含 3 特區）、368 個郵遞區號、六都方位分組、台／臺正規化與嚴格地址解析 — 這批資料當時已通過獨立驗證。被移除的 UI 元件（question-tool 等）**未重用**，本次 UI 為全新設計與實作。
- 資料改編自 use-tw-zipcode 2.1.2（MIT 授權），檔頭保留出處註解；官方參考為中華郵政 3+3 郵遞區號。
- 互動設計來自三路獨立提案（遊戲手感／空間極簡／轉換務實）收斂：地址列 token 直接操作取代精靈式線性流程；「郵戳」為招牌時刻 — 行政區點下的同一拍，郵遞區號以 scale 1.15→1 蓋入地址列並由 `aria-live`『螢幕閱讀器播報區』唸出。

## 7. 對抗式審查結果

四維度審查（正確性／後端契約／無障礙與行動裝置／風格一致性），每項發現由獨立代理讀碼反駁驗證。確認並已修復：

- **[major] same_as_billing 矛盾**：組裝器強制 hidden `on` 但帳單表單仍可能渲染，填了被靜默覆寫 → 組裝器模式下不渲染帳單表單（`onModeChange` 回報）。
- **[major] 完成度閘門只在前端**：hydration『前端接管』前可送出全空地址 → `setAddresses` 伺服器端驗證＋送出按鈕 SSR 預設 disabled。
- **[critical] 面板切換焦點遺失** → 面板容器 `tabIndex=-1` 程式聚焦。
- **[major] 輸入欄 14px 觸發 iOS 自動放大** → 全部輸入欄 16px。
- **[minor]×7**：email 格式繞過驗證、company 被抹除、摘要不顯縣市、郵遞區號無障礙標籤、缺 `aria-expanded`、貼上不可配送區訊息不實、觸擊目標偏小 — 全數修正。

審查駁回（讀碼後判定不成立，未改動）：prefill useMemo 快取疑慮、貼上路徑手勢鏈、訪客多餘 API 呼叫。

## 8. 交易、下單、風控與資料判斷影響

- **交易與下單：有前端輸入流程改動，無新增下單路徑。** 送到後端的欄位名、`setAddresses` 動作與後續配送／付款步驟完全沿用既有契約。
- **驗證變嚴，不變鬆。** 新增的伺服器端驗證只會拒絕過去可能被放行的空地址與偽造郵遞區號組合；傳統表單的自由輸入維持寬鬆（僅非空檢查）。
- **銷售區與幣別：不變。** `country_code=tw` 固定，區域切換仍由 `setAddresses` 既有邏輯處理。
- **資料判斷：郵遞區號由本機資料表推導**，不採用使用者貼上的數字；貼上解析缺任一欄即拒絕，不猜測。
- **隱私：無新增第三方請求。** 剪貼簿只在使用者點擊當下讀取；無定位權限請求；上次地址查詢為唯讀且僅登入會員自己的訂單。
- **正式站：未部署。** 本輪全部在本機完成。

## 9. 驗證

- 單元測試 5/5 通過（資料完整性、六都分組、解析、城市提示、分層）。
- `tsc --noEmit` 完整型別檢查通過 — 本專案搬離 iCloud 後首個完整通過型別檢查的 storefront 功能。
- 375×812 行動寬度真實走完：縣市 → 方位分節行政區 → 郵遞區號 106 自動蓋章＋街道欄同手勢聚焦 → 單位快捷鍵插字 → 送出 → 配送方式頁出現台灣標準配送 NT$100／快速 NT$200。無水平溢位。
- 回訪地址步驟：地址列已組好、無選盤、繼續按鈕立即可按（零點擊）。
- 資料庫核對：`province=臺北市, city=大安區, postal_code=106, country_code=tw` 與契約完全一致。
- 摘要頁顯示「106 臺北市 大安區」、帳單=配送。

## 10. 已知限制

- 組裝器⇄傳統表單切換不互帶未送出的輸入（模式狀態各自獨立）；逃生口定位為備援而非平行路徑。
- 貼上解析會把街道文字的「台」正規化為「臺」並移除空白；語意不變。
- 貼上路徑在 iOS 需系統層「允許貼上」多一次確認；`readText` 不可用時（部分 WebView）貼上按鈕自動隱藏，點選路徑不受影響。
- 回購「上次收件地址」取最近一筆訂單（不限履約狀態）；本機尚無訂單資料，該路徑由同邏輯的購物車來源間接驗證，正式環境首筆訂單後可完整驗證。
- 會員資料頁「帳單地址編輯鈕顯示電話成功訊息」為既有 bug，與本輪無關，已另立任務。

## 11. 本輪附帶查明的既有現象（未修改）

- 商品頁「已售出或不可保留」在 dev『開發模式』下會短暫顯示：那是 Suspense fallback『載入替身』的 SSR 靜態文字，選擇性 hydration 完成後才翻成可購買狀態。dev 模式編譯慢放大了這個窗口；正式建置會短很多，但 SSR 初始文字本身值得日後改善（例如改顯示「載入中」）。
