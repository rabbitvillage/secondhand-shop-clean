"use server"

import { sdk } from "@lib/config"
import { OptionValueIds } from "@lib/util/product-option-filters"
import { sortProducts } from "@lib/util/sort-products"
import { HttpTypes } from "@medusajs/types"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { getAuthHeaders } from "./cookies"
import { getRegion, retrieveRegion } from "./regions"

type ProductListQueryParams = (HttpTypes.FindParams &
  HttpTypes.StoreProductListParams) & {
  options?: string[]
  option_value_id?: string | string[]
}

export const listProducts = async ({
  pageParam = 1,
  queryParams,
  countryCode,
  regionId,
}: {
  pageParam?: number
  queryParams?: ProductListQueryParams
  countryCode?: string
  regionId?: string
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: ProductListQueryParams
}> => {
  if (!countryCode && !regionId) {
    throw new Error("Country code or region ID is required")
  }

  const limit = queryParams?.limit || 12
  const _pageParam = Math.max(pageParam, 1)
  const offset = _pageParam === 1 ? 0 : (_pageParam - 1) * limit

  let region: HttpTypes.StoreRegion | undefined | null

  if (countryCode) {
    region = await getRegion(countryCode)
  } else {
    region = await retrieveRegion(regionId!)
  }

  if (!region) {
    return {
      response: { products: [], count: 0 },
      nextPage: null,
    }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[]; count: number }>(
      `/store/products`,
      {
        method: "GET",
        query: {
          limit,
          offset,
          region_id: region?.id,
          fields:
            "*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder,*variants.images,*variants.options,+metadata,+tags,",
          ...queryParams,
        },
        headers,
        cache: "no-store",
      },
    )
    .then(({ products, count }) => {
      const nextPage = count > offset + limit ? pageParam + 1 : null

      return {
        response: {
          products,
          count,
        },
        nextPage: nextPage,
        queryParams,
      }
    })
}

/**
 * This will fetch 100 products to the Next.js cache and sort them based on the sortBy parameter.
 * It will then return the paginated products based on the page and limit parameters.
 */
export const listProductsWithSort = async ({
  page = 0,
  queryParams,
  sortBy = "created_at",
  countryCode,
  optionValueIds,
}: {
  page?: number
  queryParams?: ProductListQueryParams
  sortBy?: SortOptions
  countryCode: string
  optionValueIds?: OptionValueIds
}): Promise<{
  response: { products: HttpTypes.StoreProduct[]; count: number }
  nextPage: number | null
  queryParams?: ProductListQueryParams
}> => {
  const limit = queryParams?.limit || 12
  const optionFilters = Array.from(
    new Set((optionValueIds || []).filter(Boolean)),
  )

  const {
    response: { products },
  } = await listProducts({
    pageParam: 0,
    queryParams: {
      ...queryParams,
      ...(optionFilters.length ? { option_value_id: optionFilters } : {}),
      limit: 100,
    },
    countryCode,
  })

  const sortedProducts = sortProducts(products, sortBy)

  const pageParam = (page - 1) * limit

  const filteredCount = products.length

  const nextPage = filteredCount > pageParam + limit ? pageParam + limit : null

  const paginatedProducts = sortedProducts.slice(pageParam, pageParam + limit)

  return {
    response: {
      products: paginatedProducts,
      count: filteredCount,
    },
    nextPage,
    queryParams,
  }
}

export type FeaturedHeroProduct = {
  id: string
  title: string
  handle: string
  subtitle: string | null
  description: string | null
  heroSlot: number
  heroColor: string
  heroImage: string | null
}

const HERO_COLORS = ["#F8D94E", "#C9B79D", "#8FA69D"]
const HERO_IMAGE_HOSTNAME =
  process.env.NEXT_PUBLIC_IMAGE_HOST_HOSTNAME?.trim().toLowerCase() ||
  "img.example.com"

const isHeroEnabled = (value: unknown) => value === true || value === "true"

const getHeroSlot = (value: unknown) => {
  const slot = Number(value)

  if (!Number.isInteger(slot) || slot < 1 || slot > 3) {
    return null
  }

  return slot
}

const getHeroColor = (value: unknown, slot: number) => {
  if (typeof value !== "string") {
    return HERO_COLORS[slot - 1]
  }

  return /^#[0-9A-Fa-f]{6}$/.test(value) ? value : HERO_COLORS[slot - 1]
}

const getHeroImage = (value: unknown) => {
  if (typeof value !== "string" || !value.trim()) {
    return null
  }

  try {
    const url = new URL(value)

    if (
      url.protocol !== "https:" ||
      url.hostname.toLowerCase() !== HERO_IMAGE_HOSTNAME
    ) {
      return null
    }

    return url.toString()
  } catch {
    return null
  }
}

const listHeroCandidateProducts = async ({
  countryCode,
}: {
  countryCode: string
}): Promise<HttpTypes.StoreProduct[]> => {
  const region = await getRegion(countryCode)

  if (!region) {
    return []
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[] }>("/store/products", {
      method: "GET",
      query: {
        limit: 100,
        region_id: region.id,
        fields: "id,title,handle,subtitle,description,+metadata",
      },
      headers,
      cache: "no-store",
    })
    .then(({ products }) => products)
}

export const listFeaturedHeroProducts = async ({
  countryCode,
}: {
  countryCode: string
}): Promise<FeaturedHeroProduct[]> => {
  const products = await listHeroCandidateProducts({ countryCode })

  const configuredProducts = products
    .map<FeaturedHeroProduct | null>((product) => {
      const metadata = product.metadata || {}
      const slot = getHeroSlot(metadata.featured_hero_slot)

      if (!isHeroEnabled(metadata.featured_hero_enabled) || !slot) {
        return null
      }

      return {
        id: product.id,
        title: product.title,
        handle: product.handle,
        subtitle: product.subtitle,
        description: product.description,
        heroSlot: slot,
        heroColor: getHeroColor(metadata.featured_hero_color, slot),
        heroImage: getHeroImage(metadata.featured_hero_image_url),
      }
    })
    .filter((product): product is FeaturedHeroProduct => product !== null)
    .sort((a, b) => a.heroSlot - b.heroSlot)

  return configuredProducts.slice(0, 3)
}
