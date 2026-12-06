export const formatPublicOrderReference = ({
  displayId,
  createdAt,
}: {
  displayId: number | string
  createdAt: string | Date
}) => {
  const date = new Date(createdAt).toISOString().slice(0, 10).replaceAll("-", "")
  const sequence = String(displayId).padStart(6, "0")

  return `SHOP-${date}-${sequence}`
}
