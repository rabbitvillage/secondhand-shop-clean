# FR: 二手衣物販售網初始架構定義

## Summary『摘要』

本次先完成二手衣物販售網的初始 architecture『架構』定義，不開始 implementation『實作構築』。專案方向採用 Medusa『梅杜莎，無頭電商後端』搭配 storefront『店面前端』，正式商品圖片由未來 VPS『虛擬私人伺服器』自有圖床承擔，本機工作區維持在 40GB『四十GB』以內。

## 1. What changed『這次改了什麼』

建立第一版二手衣物販售網的架構決策：

- backend『後端』採用 Medusa『梅杜莎，無頭電商後端』。
- frontend『前端』優先評估 official open-source starter『官方開源起始範本』，首選 Medusa DTC Starter『梅杜莎直售電商範本』或其 storefront『店面前端』部分。
- product type『商品型別』暫時保留空白，不預先替衣物建立固定型別。
- membership『會員制度』列為第一版必要能力。
- payment『金流』暫緩，不在第一版接 Stripe『金流服務』或其他第三方付款。
- production images『正式商品圖片』不放在 repo『程式倉庫』或本機工作區，改由未來 VPS image host『虛擬主機自有圖床』保存。
- local workspace『本機工作區』容量上限設定為 40GB『四十GB』。

## 2. Why it changed『為什麼要改』

二手衣物商品具有一件一件獨立上架的特性，商品狀態、照片、尺寸、瑕疵與描述都可能不同，因此初期需要彈性高於固定分類。金流與圖片儲存都先延後或外部化，可以降低第一版複雜度，也避免本機空間被商品圖片快速吃滿。

## 3. Previous behavior『修改前是什麼行為』

專案尚未有正式架構文件，也尚未明確定義：

- headless backend『無頭後端』與 frontend『前端』的分工。
- 二手衣物 product type『商品型別』是否要先建模。
- membership『會員制度』與 payment『金流』的優先順序。
- production images『正式商品圖片』要放在本機、第三方物件儲存，或自有 VPS『虛擬私人伺服器』圖床。
- local storage budget『本機儲存預算』上限。

## 4. New behavior『修改後是什麼行為』

後續構築時依照下列邊界執行：

- Medusa『梅杜莎，無頭電商後端』負責商品、會員、庫存、訂單資料與管理後台。
- storefront『店面前端』負責商品列表、商品細節頁、會員登入與購物體驗。
- Product『商品』以單件二手衣物為主要單位，不先大量使用 variant『商品規格』處理衣物差異。
- product type『商品型別』先留空，等使用者完成分類規劃後再補。
- 第一版先保留衣物細節欄位，例如 condition『衣況』、measurements『平量尺寸』、material『材質』、color『顏色』、brand『品牌』、flaws『瑕疵說明』、source_note『來源備註』。
- customer accounts『會員帳號』要納入第一版架構。
- payment『金流』暫緩，第一版可先採展示、會員、購物車或聯絡購買流程。
- Medusa『梅杜莎，無頭電商後端』只保存 image URL『圖片網址』，正式圖片檔由 VPS image host『虛擬主機自有圖床』管理。
- 本機只保留 sample images『範例圖片』與開發資料，不保存大量正式商品圖片。

## 5. Files affected『影響了哪些檔案』

- `Docs/FR/2026-07-09-secondhand-clothing-commerce-architecture.md` - 新增本 FR『功能修訂紀錄』，保存初始架構決策與限制。
- `Docs/custom-queries/README.md` - 建立 custom queries『客製化查詢指令』文件位置與未來填寫規則。

## 6. Trading / order / risk / data impact『交易、下單、風控或資料判斷影響』

本次是 docs-only『只寫文件』架構紀錄，沒有修改 code『程式碼』、config『設定』或 database『資料庫』。

- trading『交易』：無影響。
- order『訂單／下單』：目前只定義未來訂單邊界，沒有啟用實際下單。
- risk『風控』：無影響。
- data judgment『資料判斷』：無自動判斷邏輯變更。
- payment『金流』：明確暫緩。

## Verification『驗證』

- 已先執行 `git status --short`，當下工作區沒有既有修改。
- 本次僅新增 Docs『文件資料夾』內的文件，不觸碰程式碼。
