# VPS 結帳案件、付款與配送唯讀查詢

## 用途

在不修改資料的前提下，確認正式站的結帳案件、付款提供者、地區綁定與配送選項是否完整。

## 必要參數

- PostgreSQL 容器名稱。
- PostgreSQL 使用者與資料庫名稱。
- 可登入 VPS 的 SSH 連線資訊。

## 常用查詢

以下 SQL 僅使用 `SELECT`：

```sql
select
  r.name,
  r.currency_code,
  string_agg(distinct rc.iso_2, ',') as countries,
  string_agg(distinct rpp.payment_provider_id, ',') as providers
from region r
left join region_country rc
  on rc.region_id = r.id and rc.deleted_at is null
left join region_payment_provider rpp
  on rpp.region_id = r.id and rpp.deleted_at is null
where r.deleted_at is null
group by r.id
order by r.name;

select
  so.name,
  sz.name as service_zone,
  string_agg(distinct gz.country_code, ',') as countries,
  string_agg(distinct p.currency_code || ':' || p.amount, ',') as prices
from shipping_option so
join service_zone sz on sz.id = so.service_zone_id
left join geo_zone gz
  on gz.service_zone_id = sz.id and gz.deleted_at is null
left join shipping_option_price_set sops
  on sops.shipping_option_id = so.id and sops.deleted_at is null
left join price p
  on p.price_set_id = sops.price_set_id and p.deleted_at is null
where so.deleted_at is null
group by so.id, sz.name
order by so.name;

select
  id,
  is_enabled
from payment_provider
where deleted_at is null
order by id;

select
  id,
  cart_id,
  customer_id,
  order_id,
  mode,
  status,
  currency_code,
  usdt_amount,
  tx_hash,
  sender_address,
  metadata ->> 'verification_retryable' as verification_retryable,
  metadata ->> 'verification_message' as verification_message,
  carrier,
  tracking_number,
  created_at,
  updated_at
from checkout_case
where deleted_at is null
order by created_at desc
limit 50;
```

## 結果解讀

- 台灣、中國、國際地區都應綁定目前允許的付款提供者。
- 配送選項的國家、幣別與金額必須和對應地區一致。
- `國際配送（運費另計）` 的資料庫暫存價格為 USD 0，但只能搭配 Telegram 人工報價，不代表免運；案件 metadata 應有 `requires_manual_shipping_quote=true`。
- `payment_review` 表示交易已登記但仍未通過完整鏈上核對，不等於已收款。
- `verification_retryable=true` 表示背景工作可重查；空白或 `false` 表示不應自動重試。
- `paid` 才表示系統或店主已確認收款。
- 相同 `tx_hash` 不應出現在兩個案件；資料庫唯一限制應直接拒絕。

## 不可用於直接下單的情況

- 查詢結果只反映資料庫狀態，不會授權建立訂單、確認出貨、退款或轉出資產。
- 不可把 `awaiting_payment`、`payment_review` 或僅看到交易雜湊視為收款完成。
- 不可用資料庫查詢取代 TronGrid 已確認事件核對。
- 查詢發現缺少運費、匯率或付款提供者時，應停止自助付款，不可自行補猜測值。
