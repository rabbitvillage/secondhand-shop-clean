# FR: 二手衣物販售網初始構築

## Summary『摘要』

本次依照前一份 architecture FR『架構功能修訂紀錄』開始 initial build『初始構築』，以 Medusa『梅杜莎，無頭電商後端』與 Next.js storefront『Next.js 店面前端』建立二手衣物販售網骨架。同步加入 Next.js『前端框架』安全版本檢查、dependency overrides『依賴覆寫』與 40GB『四十GB』本機容量限制驗證。

## 1. What changed『這次改了什麼』

- 匯入 Medusa DTC Starter『梅杜莎直售電商起始範本』作為 monorepo『單一倉庫多應用』基底。
- 將 package names『套件名稱』改為本專案命名：`@secondhand/backend`、`@secondhand/storefront`。
- 將 storefront『店面前端』品牌文案改為二手衣物選品店。
- 將 cart『購物車』語意調整為 reservation list『保留清單』，避免第一版誤導成已啟用金流。
- 將 checkout『結帳』頁改為 inquiry purchase『詢問購買』流程，保留會員登入與人工確認。
- 將 product detail『商品細節』頁改為顯示 condition『衣況』、measurements『平量尺寸』、brand『品牌』、color『顏色』、flaws『瑕疵』與 source_note『來源備註』。
- 將 seed data『種子資料』改成單件二手衣物樣本，product type『商品型別』保持空白，不預先分類。
- 新增 VPS image host『虛擬主機圖床』環境變數設定，正式圖片只保存 image URL『圖片網址』。
- 升級 Next.js『前端框架』至 `15.5.20`，並加入 dependency overrides『依賴覆寫』降低已知套件漏洞。
- 修正 Next.js outputFileTracingRoot『輸出追蹤根目錄』，避免誤判到使用者家目錄的其他 lockfile『鎖定檔』。
- 讓 generateStaticParams『產生靜態路徑』在 Medusa backend『梅杜莎後端』離線時安全略過，避免 build『建置』失敗。

## 2. Why it changed『為什麼要改』

使用 open-source starter『開源起始範本』可以快速取得會員、商品、保留清單與後台能力。二手衣物第一版需要先能展示每件衣物細節，但 payment『金流』暫緩，因此把購物車與結帳流程先改成保留與人工確認。

使用者補充曾因 Next.js『前端框架』過舊遭遇入侵，因此本次將安全版本檢查列為構築必要項目，避免從一開始就帶入過期 Next.js『前端框架』或高風險依賴。

## 3. Previous behavior『修改前是什麼行為』

- 專案只有 Docs『文件資料夾』與初始 architecture FR『架構功能修訂紀錄』。
- 尚未有 backend『後端』、storefront『店面前端』、package manager『套件管理』、seed data『種子資料』或 build flow『建置流程』。
- 尚未執行 Next.js『前端框架』安全版本檢查。

## 4. New behavior『修改後是什麼行為』

- `apps/backend` 提供 Medusa『梅杜莎，無頭電商後端』、Admin『管理後台』與 seed data『種子資料』。
- `apps/storefront` 提供 Next.js storefront『Next.js 店面前端』。
- 第一版可呈現二手衣物列表、商品細節、會員入口、保留清單與詢問購買頁。
- payment『金流』仍暫緩，沒有啟用 Stripe『金流服務』。
- formal product images『正式商品圖片』不放本機，只透過 image URL『圖片網址』引用未來 VPS image host『虛擬主機圖床』。
- Next.js『前端框架』固定在 `15.5.20`，高於官方公告中 15.5.x security patched version『安全修補版本』最低線。
- `pnpm audit --audit-level moderate` 目前只剩 4 個 low『低』漏洞，critical『重大』、high『高』、moderate『中』皆為 0。
- 本機專案目前約 1.9GB『1.9GB，本機使用量』，低於 40GB『四十GB』上限。

## 5. Files affected『影響了哪些檔案』

- `README.md` - 改成本專案說明、啟動方式、圖片策略與容量限制。
- `package.json` - 設定 workspace scripts『工作區指令』與安全版 turbo『建置工具』。
- `pnpm-workspace.yaml` - 設定 workspace packages『工作區套件』與 dependency overrides『依賴覆寫』。
- `pnpm-lock.yaml` - 鎖定實際依賴版本。
- `apps/backend/package.json` - 設定 Medusa backend『梅杜莎後端』套件、seed script『種子資料指令』與安全依賴。
- `apps/backend/.env.template` - 加入 sample image host『範例圖床』設定。
- `apps/backend/src/migration-scripts/initial-data-seed.ts` - 改成二手衣物單件商品樣本與 1 件庫存。
- `apps/storefront/package.json` - 設定 Next.js『前端框架』、安全依賴與本專案 storefront『店面前端』描述。
- `apps/storefront/.env.template` - 加入 VPS image host『虛擬主機圖床』設定。
- `apps/storefront/next.config.js` - 加入 image host『圖床』白名單與 outputFileTracingRoot『輸出追蹤根目錄』。
- `apps/storefront/src/app/**` - 調整首頁、商品、分類、系列、結帳頁與 metadata『頁面摘要資料』。
- `apps/storefront/src/modules/**` - 調整商品細節、保留清單、導覽、頁尾與二手衣物文案。

## 6. Trading / order / risk / data impact『交易、下單、風控或資料判斷影響』

- trading『交易』：無影響，本專案不是交易系統。
- order『訂單／下單』：第一版保留 Medusa『梅杜莎』訂單能力，但 storefront『店面前端』不直接進入付款下單；改為詢問購買。
- risk『風控』：無金融風控變更。
- data judgment『資料判斷』：商品型別仍留空，沒有加入自動分類判斷。
- payment『金流』：仍暫緩，沒有啟用 Stripe『金流服務』。

## Verification『驗證』

- `pnpm install`
- `pnpm audit --audit-level moderate`：只剩 4 個 low『低』漏洞。
- `pnpm build`：backend『後端』與 storefront『店面前端』皆建置成功。
- `du -sh . node_modules apps/backend/.medusa apps/storefront/.next`：專案總量約 1.9GB『1.9GB』，低於 40GB『四十GB』上限。
