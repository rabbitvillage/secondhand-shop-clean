# FR: 頁尾 Codex 紀念圖標

## 1. What changed

- 在頁尾技術署名區加入與既有圖標相同尺寸、灰階風格的 Codex 圖標。
- 圖標使用 OpenAI 官方 Blossom 輪廓，並加入讀屏標籤與滑鼠提示。
- 點擊圖標會在新分頁開啟 OpenAI 官方 Codex 頁面。
- 手機版頁尾底列改為上下排列，避免著作權文字與技術圖標互相擠壓。

## 2. Why it changed

使用者希望在網站頁尾留下 Codex 參與專案構築的紀念，同時維持既有 Medusa 與 Next.js 圖標的視覺風格。

## 3. Previous behavior

頁尾只顯示 Medusa 與 Next.js 圖標及其官方連結。

## 4. New behavior

頁尾依序顯示 Medusa、Next.js 與 Codex 圖標。Codex 圖標可點擊，並導向 OpenAI 官方 Codex 頁面；手機版會將著作權資訊與技術署名分成上下兩行，較寬畫面維持左右排列。

## 5. Files affected

- `apps/storefront/src/modules/common/icons/codex.tsx` - 新增 Codex 圖標元件。
- `apps/storefront/src/modules/layout/components/medusa-cta/index.tsx` - 將 Codex 圖標與官方連結加入頁尾署名區。
- `apps/storefront/src/modules/layout/templates/footer/index.tsx` - 調整頁尾底列的手機版響應式排列。
- `Docs/FR/2026-07-10-footer-codex-credit.md` - 記錄本次功能修訂。

## 6. Trading / order / risk / data impact

不影響交易、下單、風控或資料判斷。這次只修改頁尾視覺與外部連結。

## Verification

- 已執行 `node_modules/.bin/tsc --noEmit`（工作目錄：`apps/storefront`），通過。
- 已執行 `node_modules/.bin/next build`（工作目錄：`apps/storefront`），通過；僅有既有的 browserslist 資料稍舊提示。
- 已用內建瀏覽器確認桌面版三枚圖標的尺寸、基線與灰階一致。
- 已確認 Codex 圖標連結為 `https://openai.com/codex/`，使用新分頁開啟，並包含讀屏標籤。
- 已用 390 x 844 手機畫面確認著作權與技術署名上下排列、垂直重疊為 0。
- 已確認前端首頁與後端健康檢查皆回傳 HTTP 200。
