const optionTextMap: Record<string, string> = {
  Piece: "件數",
  "One-of-one": "單件",
  "One of one": "單件",
}

export default function productOptionDisplay(value?: string | null) {
  if (!value) {
    return ""
  }

  return optionTextMap[value] || value
}
