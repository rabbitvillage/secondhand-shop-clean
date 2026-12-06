import {
  getCheckoutCaseLockKey,
  getCheckoutCaseLockKeys,
  withLockedCheckoutCase,
} from "../checkout-case-lock";

describe("結帳案件共用鎖", () => {
  it("所有案件寫入共用同一把鎖，並固定額外鎖的順序", () => {
    expect(getCheckoutCaseLockKey("case_01")).toBe("checkout-case:case_01");
    expect(
      getCheckoutCaseLockKeys("case_01", [
        "telegram-start-token:hash",
        "checkout-cart:cart_01",
      ]),
    ).toEqual([
      "checkout-cart:cart_01",
      "checkout-case:case_01",
      "telegram-start-token:hash",
    ]);
  });

  it("取得案件鎖後才重新讀取最新案件", async () => {
    const calls: string[] = [];
    const lockingService = {
      execute: jest.fn(async (keys: string[], job: () => Promise<string>) => {
        calls.push(`lock:${keys.join(",")}`);
        return job();
      }),
    };
    const service = {
      retrieveCheckoutCase: jest.fn(async (id: string) => {
        calls.push(`read:${id}`);
        return { id, status: "paid" };
      }),
    };
    const container = {
      resolve: jest.fn(() => lockingService),
    };

    await expect(
      withLockedCheckoutCase({
        container: container as never,
        service,
        checkoutCaseId: "case_01",
        job: async (checkoutCase) => {
          calls.push(`job:${checkoutCase.status}`);
          return checkoutCase.status;
        },
      }),
    ).resolves.toBe("paid");
    expect(calls).toEqual([
      "lock:checkout-case:case_01",
      "read:case_01",
      "job:paid",
    ]);
  });
});
