import {
  formatPublicOrderReference,
  resolveCheckoutCaseReference,
} from "../order-reference";

describe("公開訂單編號", () => {
  it("以固定日期與補零序號產生可辨識編號", () => {
    expect(
      formatPublicOrderReference({
        displayId: 123,
        createdAt: "2026-07-19T01:23:45.000Z",
      }),
    ).toBe("SHOP-20260719-000123");
  });

  it("可由公開訂單編號反查結帳案件", async () => {
    const checkoutCase = { id: "case_01", order_id: "order_01" };
    const service = {
      listCheckoutCases: jest.fn().mockResolvedValue([checkoutCase]),
      retrieveCheckoutCase: jest.fn(),
    };
    const query = {
      graph: jest.fn().mockResolvedValue({
        data: [
          {
            id: "order_01",
            display_id: 1,
            created_at: "2026-07-18T03:00:00.000Z",
          },
        ],
      }),
    };

    await expect(
      resolveCheckoutCaseReference({
        service: service as never,
        query,
        reference: "SHOP-20260718-000001",
      }),
    ).resolves.toEqual(checkoutCase);
    expect(query.graph).toHaveBeenCalledWith(
      expect.objectContaining({ filters: { display_id: 1 } }),
    );
    expect(service.listCheckoutCases).toHaveBeenCalledWith({
      order_id: "order_01",
    });
    expect(service.retrieveCheckoutCase).not.toHaveBeenCalled();
  });

  it("保留原有內部案件編號查詢方式", async () => {
    const checkoutCase = { id: "case_01" };
    const service = {
      listCheckoutCases: jest.fn(),
      retrieveCheckoutCase: jest.fn().mockResolvedValue(checkoutCase),
    };

    await expect(
      resolveCheckoutCaseReference({
        service: service as never,
        query: { graph: jest.fn() },
        reference: "case_01",
      }),
    ).resolves.toEqual(checkoutCase);
    expect(service.retrieveCheckoutCase).toHaveBeenCalledWith("case_01");
  });
});
