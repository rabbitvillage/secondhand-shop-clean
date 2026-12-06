import {
  buildOrderCreatedOwnerNotice,
  buildUsdtClaimOwnerNotice,
  notifyOwnerSafely,
} from "../owner-notification";

describe("notifyOwnerSafely", () => {
  it("店主聊天室未設定時回報 not_configured 且不嘗試發送", async () => {
    let sent = false;
    const result = await notifyOwnerSafely({
      text: "hi",
      chatIdGetter: () => null,
      sender: async () => {
        sent = true;
      },
    });
    expect(result).toEqual({ delivered: false, reason: "not_configured" });
    expect(sent).toBe(false);
  });

  it("發送成功回報 delivered", async () => {
    const calls: Array<[string, string]> = [];
    const result = await notifyOwnerSafely({
      text: "訂單卡內容",
      chatIdGetter: () => "12345",
      sender: async (chatId, text) => {
        calls.push([chatId, text]);
      },
    });
    expect(result).toEqual({ delivered: true });
    expect(calls).toEqual([["12345", "訂單卡內容"]]);
  });

  it("發送失敗時吞掉錯誤並回報 send_failed，不往外拋", async () => {
    const result = await notifyOwnerSafely({
      text: "hi",
      chatIdGetter: () => "12345",
      sender: async () => {
        throw new Error("telegram down");
      },
    });
    expect(result).toEqual({ delivered: false, reason: "send_failed" });
  });
});

describe("推播內容", () => {
  it("訂單成立通知帶標題與完整訂單卡", () => {
    const text = buildOrderCreatedOwnerNotice("訂單 SHOP-X\n狀態：等待付款");
    expect(text).toContain("新訂單成立");
    expect(text).toContain("訂單 SHOP-X");
    expect(text).toContain("狀態：等待付款");
  });

  it("USDT 候選通知帶雜湊、紅線警語與訂單卡", () => {
    const text = buildUsdtClaimOwnerNotice({
      txHash: "abc123",
      orderCard: "訂單 SHOP-X",
    });
    expect(text).toContain("USDT 付款候選待核對");
    expect(text).toContain("abc123");
    expect(text).toContain("鏈上核對通過前不可放款、不可出貨");
    expect(text).toContain("訂單 SHOP-X");
  });
});
