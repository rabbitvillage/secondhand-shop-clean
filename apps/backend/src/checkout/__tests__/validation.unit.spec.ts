import {
  assertCheckoutProfile,
  normalizeTransactionHash,
  publicCheckoutCase,
} from "../validation";

describe("結帳案件輸入與公開資料", () => {
  it("交易雜湊會正規化成小寫並嚴格限制為 64 碼", () => {
    expect(normalizeTransactionHash("A".repeat(64))).toBe("a".repeat(64));
    expect(() => normalizeTransactionHash("not-a-hash")).toThrow(
      "64 碼十六進位交易雜湊",
    );
  });

  it("最低會員資料必須包含姓名、信箱與電話", () => {
    expect(() =>
      assertCheckoutProfile({
        first_name: "小明",
        last_name: "王",
        email: "buyer@example.com",
        phone: "",
      }),
    ).toThrow("電話");
  });

  it("對買家回應不洩漏 Telegram 啟動雜湊與店主訊息編號", () => {
    const result = publicCheckoutCase({
      id: "case_1",
      telegram_start_token_hash: "secret-hash",
      owner_message_id: "99",
      metadata: {
        assistance_requested_at: "2026-07-19T00:00:00.000Z",
        private_note: "do-not-return",
      },
    });

    expect(result).toEqual({
      id: "case_1",
      metadata: {
        assistance_requested_at: "2026-07-19T00:00:00.000Z",
        payment_claimed_at: undefined,
        verification_message: undefined,
      },
    });
  });
});
