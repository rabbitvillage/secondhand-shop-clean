export const checkoutCaseOrderIdDuplicateCheckSql = `
do $checkout_case_order_id_check$
declare
  duplicate_summary text;
begin
  select string_agg(
    duplicate_order.order_id || ' (' || duplicate_order.case_count || ' cases)',
    ', ' order by duplicate_order.order_id
  )
  into duplicate_summary
  from (
    select order_id, count(*)::text as case_count
    from checkout_case
    where order_id is not null and deleted_at is null
    group by order_id
    having count(*) > 1
    order by order_id
    limit 20
  ) as duplicate_order;

  if duplicate_summary is not null then
    raise exception using
      errcode = '23505',
      message = 'Cannot create the checkout case order_id unique index because active duplicate order links exist: ' || duplicate_summary,
      hint = 'Run SELECT order_id, array_agg(id ORDER BY created_at), count(*) FROM checkout_case WHERE order_id IS NOT NULL AND deleted_at IS NULL GROUP BY order_id HAVING count(*) > 1; reconcile every duplicate, then rerun the migration.';
  end if;
end
$checkout_case_order_id_check$;
`;
