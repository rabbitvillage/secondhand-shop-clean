# 商品上架工作台本機檢查

## 查詢用途

確認獨立商品上架工作台的繁簡中文介面、Protocol Buffers『協定緩衝區』編碼、登入狀態、LSKY Pro『蘭空圖床系統』責任邊界與三層建置是否正常。

## 需要輸入的參數

- 工作台環境變數。
- 梅杜莎後端環境變數。
- 兩個服務相同的共用密鑰。
- 後端的 `LSKY_BASE_URL`『蘭空圖床網址』、`LSKY_API_TOKEN`『蘭空存取權杖』與 `LSKY_PUBLIC_HOSTNAME`『允許的圖片網域』。

圖片流程必須維持：

- 瀏覽器只把圖片交給上架工具。
- 上架工具只把圖片轉交後端。
- 只有後端可以持有 LSKY Pro Token『蘭空圖床存取權杖』。
- Medusa『梅杜莎電商後端』與前端只保存或讀取圖片 URL『網址』。

## 查詢指令

```bash
pnpm --filter @secondhand/uploader test
pnpm --filter @secondhand/uploader build
pnpm --filter @secondhand/backend test:unit
pnpm --filter @secondhand/backend build
pnpm --filter @secondhand/storefront build
```

只檢查設定名稱，不輸出權杖：

```bash
sed -n 's/^\(LSKY_[A-Z_]*\)=.*/\1=<redacted>/p' apps/backend/.env
```

需要只驗證封包、不建立商品時，可把同一份二進位封包送到 `/product-upload/validate`『商品封包驗證入口』；回應必須明確顯示沒有建立商品。

需要驗證真正的商品、庫存與公開流程時，確認目前只連到本機資料庫後執行：

```bash
CONFIRM_PRODUCT_UPLOAD_SMOKE=yes pnpm --filter @secondhand/backend smoke:product-upload
```

這個指令會建立一筆專用測試商品，確認公開與庫存一件後立即刪除。沒有設定明確開關時，指令必須拒絕執行。

## 結果解讀

- 工作台測試通過：代表介面字典鍵一致、沒有未允許的英文描述、登入簽章與瀏覽器封包固定樣本正確。
- 後端單元測試通過：代表後端可解碼相同固定封包、驗證必要欄位，並限制圖床格式與回傳網域。
- 三層建置通過：代表後端、上架工具及前端的程式介面相容。
- `LSKY_API_TOKEN`『蘭空存取權杖』未設定或地端無法連到圖床時，圖片上傳失敗是預期行為；不可回退成匿名或本機落地。
- 新圖片上傳成功後，回傳網址的 hostname『網域名稱』必須等於 `LSKY_PUBLIC_HOSTNAME`『允許的圖片網域』。

## 不可拿來判斷的事項

- 沒有使用真實 Token『存取權杖』完成一次受控上傳前，這些檢查不能證明正式圖床帳號權限已啟用。
- 沒有實際執行完整上架前，不能據此判斷梅杜莎商品、庫存或公開狀態已寫入。
- 不可把本機測試結果當作正式訂單、金流或可販售庫存依據。
