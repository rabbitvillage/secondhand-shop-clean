# FR: 地端商品圖片綁定 LSKY Pro

## Summary

依後端、上架工具、前端的順序完成正式商品圖片整合。新圖片由後端持有權杖並上傳至 LSKY Pro『蘭空圖床系統』，商品與前端繼續只使用圖片 URL『網址』。

## 1. What changed

### 後端

- 新增受 `PRODUCT_UPLOAD_SHARED_SECRET`『服務間共用密鑰』保護的商品圖片上傳入口。
- 後端驗證圖片大小、宣告格式與實際檔案內容，只接受 JPG、PNG、WebP。
- 後端使用 `LSKY_API_TOKEN`『蘭空存取權杖』呼叫 `POST /api/v1/upload`『蘭空圖片上傳介面』。
- 圖床回傳網址必須使用 HTTPS『加密網頁連線』，且網域必須符合 `LSKY_PUBLIC_HOSTNAME`『允許的圖片網域』。
- 圖床權杖只存在後端環境，不傳至上架工具或瀏覽器。

### 上架工具

- 新圖片不再寫入 `apps/uploader/data/uploads/`『本機圖片目錄』。
- 上架工具驗證基本格式後，以原始圖片位元組轉交後端。
- 保留舊本機草稿圖片的唯讀顯示能力，不刪除既有檔案。
- 移除環境範本中的既有明文工作台密碼，改為空白設定欄位。

### 前端

- 確認商品列表、商品頁、購物車及訂單介面原本就直接讀取 Medusa『梅杜莎電商後端』的圖片網址。
- 將 `img.example.com` 設為預設正式圖片網域，無須另建圖片同步流程。

## 2. Why it changed

正式商品圖片應由 VPS『虛擬私人伺服器』圖床管理，不應保存在地端上架工具或 Git『版本控管』。同時，圖床權杖必須限制在後端，避免暴露於瀏覽器與獨立上架工具。

## 3. Previous behavior

- 瀏覽器把圖片送至上架工具。
- 上架工具將圖片寫入本機 `data/uploads`『本機上傳目錄』並回傳本機 URL『網址』。
- 後端把該本機 URL 寫入商品。
- 前端顯示後端提供的本機 URL。

## 4. New behavior

1. 瀏覽器把圖片送至上架工具。
2. 上架工具把原始圖片轉交受保護的後端入口。
3. 後端驗證圖片並使用私有權杖上傳至 LSKY Pro。
4. 後端只接受核准圖床網域的 HTTPS 圖片網址。
5. 上架工具將圖床網址放入商品封包。
6. Medusa 保存圖床網址，前端自動顯示該網址。

若後端沒有設定 `LSKY_API_TOKEN`『蘭空存取權杖』，或地端無法連線至正式圖床，圖片上傳會明確失敗。這是可接受的預期行為；系統不會匿名上傳，也不會回退成本機落地。

## 5. Files affected

- `apps/backend/src/product-upload/image-host.ts`『圖床整合與驗證』
- `apps/backend/src/api/product-upload/images/route.ts`『後端商品圖片入口』
- `apps/backend/src/api/middlewares.ts`『圖片原始資料大小限制』
- `apps/backend/src/product-upload/__tests__/image-host.unit.spec.ts`『後端圖床單元測試』
- `apps/backend/.env.template`『後端環境範本』
- `apps/uploader/server.mjs`『上架工具伺服器』
- `apps/uploader/public/app.js`『上架工具瀏覽器介面』
- `apps/uploader/tests/server.test.mjs`『上架工具測試』
- `apps/uploader/.env.template`『上架工具環境範本』
- `apps/uploader/README.md`『上架工具說明』
- `apps/storefront/next.config.js`『前端圖片網域設定』
- `apps/storefront/.env.template`『前端環境範本』
- `Docs/custom-queries/product-uploader-local-check.md`『本機檢查指令』
- `Docs/FR/FR-2026-07-17-lsky-product-image-binding.md`『本次功能修訂紀錄』

本機忽略於 Git『版本控管』的 `apps/storefront/.env.local` 也已填入非敏感圖床網域；後端的真實圖床權杖尚未寫入。

## 6. Trading / order / risk / data impact

- 不影響交易、付款、下單或風控。
- 不改變單件庫存、價格、商品公開或訂單流程。
- 影響商品圖片資料來源：新商品只接受經後端驗證的正式圖床網址。
- 不遷移、不修改也不刪除既有商品或既有圖片。

## Verification

- 後端圖床與商品驗證單元測試通過。
- 後端正式建置通過。
- 上架工具測試與建置通過。
- 前端正式建置通過，並成功產生商品頁。
- 未使用真實圖床權杖執行上傳；地端連線失敗屬可接受範圍。
