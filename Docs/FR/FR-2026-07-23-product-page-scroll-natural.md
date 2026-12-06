# FR-2026-07-23｜商品頁捲動改為三欄一起自然捲動（移除側欄 sticky）

## 這次改了什麼

移除商品頁模板 [products/templates/index.tsx](../../apps/storefront/src/modules/products/templates/index.tsx) 左右兩側欄的 `sticky`『黏著定位』（`small:sticky small:top-48`），讓左（商品資訊）、中（商品圖）、右（價格／加入保留清單）三欄在桌面一起自然捲動。

## 為什麼要改

回報：商品頁捲動邏輯反直覺——中間商品圖（較高）會先被捲動，左右兩側欄卻被釘住不動，直到中間圖捲到底後兩側才跟著捲。這種「側欄凍結、只有中間在動」的行為對人類捲動反射來說像是一種干擾。

原因：左右欄為 `small:sticky small:top-48`、中間圖為一般流且較高。捲動時兩側欄一到 `top-48` 就黏住不動，中間圖繼續捲，形成側欄凍結感。

## 修改前行為

- 左欄（`ProductInfo` + `ProductTabs`）與右欄（`ProductActions` 價格／按鈕）在 `small`（≥1024px）以上為 `sticky`、黏在距頂 `top-48` 處。
- 捲動時側欄凍結、僅中間商品圖捲動，直到容器（以最高的中間圖為準）到底，側欄才釋放跟著捲。

## 修改後行為

- 移除左右欄的 `small:sticky small:top-48`，兩側欄改為一般流（`static`）。
- 三欄一起隨頁面自然捲動：實測捲動 300px，左右欄的視窗頂端位置同步位移 300px（未凍結）。
- 版面與寬度不變（仍為左 300px／中 1fr／右 300px 的 `small:flex-row`），僅捲動行為改變。
- 取捨：原本 sticky 的用意是讓「加入保留清單」按鈕在瀏覽長圖時持續可見；本次依直覺體驗優先，改為自然捲動而捨棄該持續可見性。本測試商品僅單張圖、頁面不長，影響小。

## 影響檔案

- `apps/storefront/src/modules/products/templates/index.tsx`

## 交易、下單、風控與資料判斷影響

無。純前端捲動／定位行為調整，不影響商品資料、價格、下單、金流、風控或庫存邏輯。加入保留清單的功能與按鈕本身未變動。

## 驗證與部署

- 商品頁 `/tw/products/local-dev-checkout-test-jacket`，1280px 桌面。
- 三欄 `position` 由左右欄 `sticky` 變為 `static`／中欄 `relative`。
- 捲動測試：`window.scrollBy(0,300)` 後，左右欄視窗頂端各位移 300px（`frozen=false`），確認三欄一起捲動、無凍結。
- browser console『主控台』無錯誤。
