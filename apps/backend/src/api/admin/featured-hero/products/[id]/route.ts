import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";

type FeaturedHeroBody = {
  enabled?: boolean;
  slot?: number;
  color?: string;
};

const HERO_COLOR_PATTERN = /^#[0-9A-Fa-f]{6}$/;

const getMetadata = (metadata: unknown): Record<string, unknown> =>
  metadata && typeof metadata === "object"
    ? (metadata as Record<string, unknown>)
    : {};

const isEnabled = (value: unknown) => value === true || value === "true";

const getStoredSlot = (value: unknown) => {
  const slot = Number(value);

  return Number.isInteger(slot) && slot >= 1 && slot <= 3 ? slot : null;
};

const normalizeSlot = (slot: unknown) => {
  const normalizedSlot = Number(slot);

  if (
    !Number.isInteger(normalizedSlot) ||
    normalizedSlot < 1 ||
    normalizedSlot > 3
  ) {
    return 1;
  }

  return normalizedSlot;
};

const normalizeColor = (color: unknown) =>
  typeof color === "string" && HERO_COLOR_PATTERN.test(color)
    ? color
    : "#F8D94E";

export async function POST(
  req: MedusaRequest<FeaturedHeroBody>,
  res: MedusaResponse,
) {
  const productId = req.params.id;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);

  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "metadata"],
    pagination: {
      skip: 0,
      take: 1000,
    },
  });

  const products = data as Array<{
    id: string;
    metadata?: Record<string, unknown> | null;
  }>;
  const product = products.find((item) => item.id === productId);

  if (!product) {
    res.status(404).json({ message: "找不到指定商品。" });
    return;
  }

  const enabled = req.body.enabled === true;
  const slot = normalizeSlot(req.body.slot);
  const metadata = {
    ...getMetadata(product.metadata),
    featured_hero_enabled: enabled,
    featured_hero_slot: slot,
    featured_hero_color: normalizeColor(req.body.color),
  };

  const conflictingProducts = enabled
    ? products.filter((item) => {
        if (item.id === productId) {
          return false;
        }

        const itemMetadata = getMetadata(item.metadata);

        return (
          isEnabled(itemMetadata.featured_hero_enabled) &&
          getStoredSlot(itemMetadata.featured_hero_slot) === slot
        );
      })
    : [];

  const { result } = await updateProductsWorkflow(req.scope).run({
    input: {
      products: [
        {
          id: productId,
          metadata,
        },
        ...conflictingProducts.map((item) => ({
          id: item.id,
          metadata: {
            ...getMetadata(item.metadata),
            featured_hero_enabled: false,
          },
        })),
      ],
    },
  });

  res.json({
    product: result.find((item) => item.id === productId),
    replaced_product_ids: conflictingProducts.map((item) => item.id),
  });
}
