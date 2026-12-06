# FR：頁尾第四個品牌圖示

## 1. 這次改了什麼

- 在頁尾 `Powered by『技術來源標示』` 區域新增第四個圖示。
- 使用使用者提供的 Kraken 標誌圖片，尺寸與既有 Medusa、Next.js、Codex 圖示一致。
- 圖示以純圖片形式呈現，不設定外部連結。

## 2. 為什麼要改

使用者希望在頁尾的技術來源標示中加入指定圖案，作為專案識別的一部分，同時維持現有頁尾排列與低調灰階風格。

## 3. 修改前的行為

頁尾 `Powered by『技術來源標示』` 只顯示 Medusa、Next.js 與 Codex 三個圖示，前三個圖示皆可點擊前往對應外部網站。

## 4. 修改後的行為

頁尾會依序顯示原有三個技術圖示與第四個 Kraken 圖示。第四個圖示只作為視覺標誌，不是連結，不會導向外部網站。

## 5. 影響檔案

- `apps/storefront/src/modules/layout/components/medusa-cta/index.tsx`
- `apps/storefront/public/images/brand/kraken-mark.png`
- `Docs/FR/2026-07-10-footer-kraken-mark.md`

## 6. 是否影響交易、下單、風控或資料判斷

不影響交易、下單、風控或資料判斷。這次只新增頁尾視覺標誌與本地圖片資產。
