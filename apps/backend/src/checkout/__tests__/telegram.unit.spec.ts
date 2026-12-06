import {
  canTelegramUserReadCheckoutCase,
  decideTelegramStartTokenConsumption,
  getTelegramBotLink,
  getTelegramStartTokenLockKey,
  isTelegramOwnerUser,
} from "../telegram";

// Synthetic test identifiers (not real Telegram chats or users).
const FAKE_GROUP_CHAT = "-100" + "123456789";
const FAKE_OWNER = "998877";

describe("Telegram 案件深連結", () => {
  const originalUsername = process.env.TELEGRAM_BOT_USERNAME;
  const originalOwnerChatId = process.env.TELEGRAM_OWNER_CHAT_ID;
  const originalOwnerUserId = process.env.TELEGRAM_OWNER_USER_ID;

  afterEach(() => {
    if (originalUsername === undefined) {
      delete process.env.TELEGRAM_BOT_USERNAME;
    } else {
      process.env.TELEGRAM_BOT_USERNAME = originalUsername;
    }
    if (originalOwnerChatId === undefined) {
      delete process.env.TELEGRAM_OWNER_CHAT_ID;
    } else {
      process.env.TELEGRAM_OWNER_CHAT_ID = originalOwnerChatId;
    }
    if (originalOwnerUserId === undefined) {
      delete process.env.TELEGRAM_OWNER_USER_ID;
    } else {
      process.env.TELEGRAM_OWNER_USER_ID = originalOwnerUserId;
    }
  });

  it("保留有效的一次性案件憑證作為 start 參數", () => {
    process.env.TELEGRAM_BOT_USERNAME = "example_shop_bot";
    const startToken = ["AbCdEfGh", "IjKlMnOpQrStUvWxYz_12345"].join("");

    expect(getTelegramBotLink(startToken)).toBe(
      `https://t.me/example_shop_bot?start=${startToken}`,
    );
  });

  it("沒有機器人帳號時不產生無效連結", () => {
    delete process.env.TELEGRAM_BOT_USERNAME;

    expect(getTelegramBotLink("token")).toBeNull();
  });

  it("一次性 start 憑證使用獨立鎖定鍵", () => {
    expect(getTelegramStartTokenLockKey("hashed-token")).toBe(
      "telegram-start-token:hashed-token",
    );
  });

  it("鎖內重讀後拒絕已消耗或已換新的 start 憑證", () => {
    expect(
      decideTelegramStartTokenConsumption({
        storedTokenHash: null,
        requestedTokenHash: "hashed-token",
        senderId: 123,
      }),
    ).toBe("invalid");
    expect(
      decideTelegramStartTokenConsumption({
        storedTokenHash: "new-token",
        requestedTokenHash: "old-token",
        senderId: 123,
      }),
    ).toBe("invalid");
  });

  it("只允許原綁定使用者消耗仍有效的 start 憑證", () => {
    expect(
      decideTelegramStartTokenConsumption({
        storedTokenHash: "hashed-token",
        requestedTokenHash: "hashed-token",
        telegramUserId: "123",
        senderId: 123,
      }),
    ).toBe("allowed");
    expect(
      decideTelegramStartTokenConsumption({
        storedTokenHash: "hashed-token",
        requestedTokenHash: "hashed-token",
        telegramUserId: "456",
        senderId: 123,
      }),
    ).toBe("bound_to_other_user");
  });

  it("群組聊天室編號本身不會授予店主權限", () => {
    process.env.TELEGRAM_OWNER_CHAT_ID = FAKE_GROUP_CHAT;
    delete process.env.TELEGRAM_OWNER_USER_ID;

    expect(isTelegramOwnerUser(998877)).toBe(false);
  });

  it("只以明確的店主使用者編號授予店主權限", () => {
    process.env.TELEGRAM_OWNER_CHAT_ID = FAKE_GROUP_CHAT;
    process.env.TELEGRAM_OWNER_USER_ID = FAKE_OWNER;

    expect(isTelegramOwnerUser(998877)).toBe(true);
    expect(isTelegramOwnerUser(112233)).toBe(false);
  });

  it("正數私人聊天室編號可安全沿用為店主使用者編號", () => {
    process.env.TELEGRAM_OWNER_CHAT_ID = FAKE_OWNER;
    delete process.env.TELEGRAM_OWNER_USER_ID;

    expect(isTelegramOwnerUser(998877)).toBe(true);
  });

  it("只讓店主或案件已綁定買家讀取案件摘要", () => {
    expect(
      canTelegramUserReadCheckoutCase({
        senderId: 123,
        chatId: 456,
        telegramUserId: "123",
        telegramChatId: "456",
        owner: false,
      }),
    ).toBe(true);
    expect(
      canTelegramUserReadCheckoutCase({
        senderId: 999,
        chatId: 456,
        telegramUserId: "123",
        telegramChatId: "456",
        owner: false,
      }),
    ).toBe(false);
    expect(
      canTelegramUserReadCheckoutCase({
        senderId: 999,
        chatId: 999,
        telegramUserId: "123",
        telegramChatId: "456",
        owner: true,
      }),
    ).toBe(true);
  });
});
