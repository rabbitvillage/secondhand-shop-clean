# VPS 商店售價幣別檢查

## 查詢用途

以唯讀方式確認 Medusa『梅杜莎電商後端』的商店支援幣別、區域國家對應、稅區與商品變體價格。適合在幣別校正或版本部署前後比對，不會新增、修改或刪除資料。

## 需要輸入的參數

- `POSTGRES_USER`：正式 PostgreSQL『關聯式資料庫』使用者。
- `POSTGRES_DB`：正式資料庫名稱。
- 正式資料庫容器名稱：`secondhand-shop-postgres`。
- SSH『安全遠端連線』主機：`<SSH_USER>@<SERVER_HOST>`，連接埠 `<SSH_PORT>`。

## 指令

先登入 VPS『虛擬私人伺服器』，再執行：

```bash
docker exec secondhand-shop-postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -X -A -F '|' -P pager=off \
  -c "select s.name, s.default_region_id,
             sc.currency_code, sc.is_default
      from store s
      join store_currency sc on sc.store_id = s.id
      where s.deleted_at is null and sc.deleted_at is null
      order by sc.currency_code;"
```

```bash
docker exec secondhand-shop-postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -X -A -F '|' -P pager=off \
  -c "select r.id, r.name, r.currency_code,
             string_agg(rc.iso_2, ',' order by rc.iso_2) as countries
      from region r
      left join region_country rc
        on rc.region_id = r.id and rc.deleted_at is null
      where r.deleted_at is null
      group by r.id, r.name, r.currency_code
      order by r.currency_code, r.name;"
```

```bash
docker exec secondhand-shop-postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -X -A -F '|' -P pager=off \
  -c "select country_code, provider_id
      from tax_region
      where deleted_at is null
      order by country_code;"
```

```bash
docker exec secondhand-shop-postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" -X -A -F '|' -P pager=off \
  -c "select pv.id as variant_id, p.title, pr.currency_code, pr.amount,
             count(*) over (
               partition by pv.id, pr.currency_code, pr.amount
             ) as same_amount_count
      from product p
      join product_variant pv
        on pv.product_id = p.id and pv.deleted_at is null
      join product_variant_price_set pvps
        on pvps.variant_id = pv.id and pvps.deleted_at is null
      join price pr
        on pr.price_set_id = pvps.price_set_id and pr.deleted_at is null
      where p.deleted_at is null
      order by p.title, pv.id, pr.currency_code, pr.amount;"
```

## 查詢結果怎麼解讀

- 商店支援幣別應為 `cny`、`twd`、`usd`，且只有 `twd` 的 `is_default` 為真。
- TW『台灣』應屬於 TWD『新台幣』區域，CN『中國』應屬於 CNY『人民幣』區域，DK『丹麥』與 US『美國』應屬於 USD『美元』區域。
- 稅區至少應包含 `tw`、`cn` 與 `us`；存在稅區不代表已設定實際稅率。
- 商品變體必須有目前瀏覽地區對應幣別的價格，前端才能顯示 calculated price『依地區計算後價格』。
- `same_amount_count` 大於 1 只表示可能有重複價格，仍需檢查價格規則、數量區間與價格清單後才能判定。

## 不能用於交易或資料決策的情況

- 不可只因幣別與地區存在，就判定價格金額正確。
- 不可把 USD『美元』價格直接視為 USDT『泰達幣』付款金額。
- 不可因稅區存在，就判定稅率、含稅方式或法規設定已完成。
- 不可用查詢結果自行推算或批次建立 CNY『人民幣』商品價格。
- 不可因前端顯示價格，就啟用付款、真實下單或對外宣告正式營運。
