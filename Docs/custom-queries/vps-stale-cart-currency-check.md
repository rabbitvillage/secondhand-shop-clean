# VPS 舊保留清單幣別檢查

## 查詢用途

唯讀檢查尚未完成的保留清單是否仍保留與目前銷售區域不同的幣別，並確認各清單現有品項數量。適合在區域幣別調整後診斷加入商品失敗，不會修改或刪除資料。

## 需要輸入的參數

- `POSTGRES_USER`：正式 PostgreSQL『關聯式資料庫』使用者。
- `POSTGRES_DB`：正式資料庫名稱。
- 正式資料庫容器名稱：`secondhand-shop-postgres`。

## 指令

```bash
docker exec secondhand-shop-postgres \
  psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" \
  -X -A -F '|' -P pager=off \
  -c "select c.id,
             c.region_id,
             c.currency_code as cart_currency,
             r.currency_code as region_currency,
             count(cli.id) as item_count,
             c.updated_at
      from cart c
      join region r
        on r.id = c.region_id and r.deleted_at is null
      left join cart_line_item cli
        on cli.cart_id = c.id and cli.deleted_at is null
      where c.deleted_at is null
        and c.completed_at is null
      group by c.id, c.region_id, c.currency_code,
               r.currency_code, c.updated_at
      order by c.updated_at desc;"
```

## 查詢結果怎麼解讀

- `cart_currency`『保留清單幣別』應與 `region_currency`『區域幣別』相同。
- 兩者不同表示該保留清單是在區域幣別調整前建立，加入新商品時可能找不到價格。
- `item_count` 大於 0 表示清單已有品項；修復時應透過 Medusa『梅杜莎電商後端』更新流程重算，不應直接修改資料表。
- 查詢只列出尚未完成且未刪除的保留清單。

## 不能用於交易或資料決策的情況

- 不可只看幣別一致就判定商品一定有價格、庫存或配送方式。
- 不可直接用 SQL『資料庫查詢語言』改寫保留清單幣別。
- 不可直接刪除舊保留清單或品項。
- 不可把保留清單視為已付款、已成交或已扣除庫存。
