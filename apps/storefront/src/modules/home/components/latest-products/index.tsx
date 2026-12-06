import { listProductsWithSort } from "@lib/data/products"
import { HttpTypes } from "@medusajs/types"
import { Heading } from "@modules/common/components/ui"
import InteractiveLink from "@modules/common/components/interactive-link"
import ProductPreview from "@modules/products/components/product-preview"

const HOME_PRODUCT_LIMIT = 8

const LatestProducts = async ({
  countryCode,
  region,
}: {
  countryCode: string
  region: HttpTypes.StoreRegion
}) => {
  const {
    response: { products },
  } = await listProductsWithSort({
    page: 1,
    queryParams: {
      limit: HOME_PRODUCT_LIMIT,
      order: "created_at",
    },
    sortBy: "created_at",
    countryCode,
  })

  if (!products.length) {
    return null
  }

  return (
    <section
      className="w-full border-b border-ui-border-base bg-ui-bg-base"
      data-testid="home-latest-products"
    >
      <div className="content-container pb-12 pt-8 small:pb-16">
        <div className="relative mb-8 flex items-center justify-center gap-4">
          <Heading level="h2" className="text-2xl leading-8">
            最新上架
          </Heading>
          <div className="absolute right-0">
            <InteractiveLink href="/store">查看全部</InteractiveLink>
          </div>
        </div>

        <ul className="grid grid-cols-2 gap-x-4 gap-y-10 small:grid-cols-3 small:gap-x-6 medium:grid-cols-4">
          {products.map((product) => (
            <li key={product.id}>
              <ProductPreview
                product={product}
                region={region}
                thumbnailSize="square"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

export default LatestProducts
