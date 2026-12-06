import { Text } from "@modules/common/components/ui"
import { getProductPrice } from "@lib/util/get-product-price"
import { isProductSoldOut } from "@lib/util/product-availability"
import { HttpTypes } from "@medusajs/types"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import Thumbnail from "../thumbnail"
import PreviewPrice from "./price"

export default async function ProductPreview({
  product,
  isFeatured,
  region: _region,
  thumbnailSize = "full",
}: {
  product: HttpTypes.StoreProduct
  isFeatured?: boolean
  region: HttpTypes.StoreRegion
  thumbnailSize?: "full" | "square"
}) {
  // const pricedProduct = await listProducts({
  //   regionId: region.id,
  //   queryParams: { id: [product.id!] },
  // }).then(({ response }) => response.products[0])

  // if (!pricedProduct) {
  //   return null
  // }

  const { cheapestPrice } = getProductPrice({
    product,
  })
  const soldOut = isProductSoldOut(product)
  const condition =
    typeof product.metadata?.condition === "string"
      ? product.metadata.condition
      : null
  const brand =
    typeof product.metadata?.brand === "string" ? product.metadata.brand : null

  return (
    <LocalizedClientLink
      href={`/products/${product.handle}`}
      className="product-card ui-pressable-subtle group block rounded focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ui-fg-base"
    >
      <div data-testid="product-wrapper">
        <Thumbnail
          thumbnail={product.thumbnail}
          images={product.images}
          size={thumbnailSize}
          isFeatured={isFeatured}
          soldOut={soldOut}
          alt={product.title}
          className="product-card-thumbnail"
        />
        <div className="flex txt-compact-medium mt-4 justify-between">
          <div>
            <Text className="text-ui-fg-subtle" data-testid="product-title">
              {product.title}
            </Text>
            {(condition || brand) && (
              <Text className="txt-small text-ui-fg-muted mt-1">
                {[brand, condition].filter(Boolean).join(" / ")}
              </Text>
            )}
          </div>
          <div className="flex items-center gap-x-2">
            {cheapestPrice && <PreviewPrice price={cheapestPrice} />}
          </div>
        </div>
      </div>
    </LocalizedClientLink>
  )
}
