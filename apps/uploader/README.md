# 商品上架工作台

這是一個獨立於店面前端的單人商品上架服務。介面可切換繁體中文與簡體中文，逐步完成圖片、商品資料、動態細節欄位及價格後，使用 Protocol Buffers『協定緩衝區』把商品送到 Medusa『梅杜莎，無頭電商後端』並自動公開。

## 本機設定

1. 依照 `.env.template`『環境設定範本』準備環境變數。
2. `PRODUCT_UPLOADER_PASSWORD`『工作台登入密碼』只供單一操作者使用。
3. `PRODUCT_UPLOADER_SESSION_SECRET`『登入狀態簽署密鑰』與 `PRODUCT_UPLOAD_SHARED_SECRET`『服務間共用密鑰』都應使用不同的長隨機值。
4. 後端的 `PRODUCT_UPLOAD_SHARED_SECRET`『服務間共用密鑰』必須使用相同值。

## 啟動

先啟動 Medusa『梅杜莎，無頭電商後端』，再於專案根目錄執行：

```bash
pnpm uploader:dev
```

預設網址為 `http://localhost:8100`『本機商品上架工作台網址』。

## 圖片

新圖片會由上架工具轉交 Medusa『梅杜莎電商後端』，再由後端攜帶 LSKY Pro Token『蘭空圖床存取權杖』上傳至正式圖床。瀏覽器與上架工具都不保存圖床權杖，Medusa 仍只保存圖片 URL『網址』。

舊版位於 `apps/uploader/data/uploads/`『本機上傳圖片目錄』的草稿圖片不會被刪除，工作台仍可唯讀顯示；新圖片不再寫入這個目錄。

## 修改商品細節欄位

欄位定義集中於 `apps/backend/src/product-upload/schema.ts`『商品欄位設定檔』。修改欄位名稱或建議選項後，應同步提高欄位版本並重新執行測試。Protocol Buffers『協定緩衝區』固定契約位於 `proto/product_upload.proto`『商品上架協定檔』。

## 驗證

```bash
pnpm --filter @secondhand/uploader test
pnpm --filter @secondhand/uploader build
```
