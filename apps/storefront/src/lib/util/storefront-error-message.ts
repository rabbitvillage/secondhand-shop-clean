const containsChinese = (value: string) => /[\u3400-\u9fff]/.test(value)

export default function storefrontErrorMessage(
  error: unknown,
  fallback = "操作未完成，請稍後再試。",
) {
  const message = error instanceof Error ? error.message : String(error ?? "")

  if (!message) {
    return fallback
  }

  if (containsChinese(message)) {
    return message
  }

  const normalized = message.toLowerCase()

  if (
    normalized.includes("invalid email or password") ||
    normalized.includes("incorrect password")
  ) {
    return "電子信箱或密碼錯誤。"
  }

  if (
    normalized.includes("identity with email already exists") ||
    normalized.includes("email already exists")
  ) {
    return "此電子信箱已註冊。"
  }

  if (
    normalized.includes("email not verified") ||
    normalized.includes("verification required")
  ) {
    return "請先完成電子信箱驗證。"
  }

  if (
    normalized.includes("unauthorized") ||
    normalized.includes("not authenticated")
  ) {
    return "登入狀態已失效，請重新登入。"
  }

  if (
    normalized.includes("out of stock") ||
    normalized.includes("insufficient inventory")
  ) {
    return "此商品目前無法保留，可能已被其他人選走。"
  }

  if (normalized.includes("promotion") || normalized.includes("promo code")) {
    return normalized.includes("expired") ? "優惠碼已過期。" : "優惠碼無效。"
  }

  if (
    normalized.includes("network") ||
    normalized.includes("failed to fetch") ||
    normalized.includes("no response")
  ) {
    return "目前無法連線到商店服務，請稍後再試。"
  }

  if (normalized.includes("not found")) {
    return "找不到所需資料。"
  }

  if (normalized.includes("required") || normalized.includes("missing")) {
    return "必填資料不完整，請確認後再試。"
  }

  return fallback
}
