type ProductVariantStock = {
  manage_inventory?: boolean | null
  allow_backorder?: boolean | null
  inventory_quantity?: number | null
}

type ProductWithVariants = {
  variants?: ProductVariantStock[] | null
}

export const isVariantAvailableForPurchase = (
  variant?: ProductVariantStock | null,
) => {
  if (!variant) {
    return false
  }

  if (!variant.manage_inventory || variant.allow_backorder) {
    return true
  }

  return (variant.inventory_quantity ?? 0) > 0
}

export const isProductSoldOut = (product: ProductWithVariants) => {
  const variants = product.variants ?? []

  return (
    variants.length > 0 &&
    variants.every((variant) => !isVariantAvailableForPurchase(variant))
  )
}
