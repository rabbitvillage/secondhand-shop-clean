import { checkoutCaseOrderIdDuplicateCheckSql } from "../checkout-case-order-index";

describe("結帳案件訂單唯一索引遷移", () => {
  it("建立索引前檢查有效案件的重複訂單關聯", () => {
    expect(checkoutCaseOrderIdDuplicateCheckSql).toContain(
      "having count(*) > 1",
    );
    expect(checkoutCaseOrderIdDuplicateCheckSql).toContain(
      "deleted_at is null",
    );
    expect(checkoutCaseOrderIdDuplicateCheckSql).toContain("raise exception");
  });

  it("錯誤提示包含可直接執行的診斷查詢", () => {
    expect(checkoutCaseOrderIdDuplicateCheckSql).toContain(
      "SELECT order_id, array_agg(id ORDER BY created_at), count(*)",
    );
    expect(checkoutCaseOrderIdDuplicateCheckSql).toContain(
      "then rerun the migration",
    );
  });
});
