import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import {
  ContainerRegistrationKeys,
  MedusaError,
} from "@medusajs/framework/utils";
import { updateProductsWorkflow } from "@medusajs/medusa/core-flows";
import { uploadProductImageToLsky } from "../../../../../../product-upload/image-host";

type RawBodyRequest = MedusaRequest & { rawBody?: Buffer | Uint8Array };

const getMetadata = (metadata: unknown): Record<string, unknown> =>
  metadata && typeof metadata === "object"
    ? (metadata as Record<string, unknown>)
    : {};

export async function POST(req: MedusaRequest, res: MedusaResponse) {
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
  const product = (
    data as Array<{
      id: string;
      metadata?: Record<string, unknown> | null;
    }>
  ).find((item) => item.id === productId);

  if (!product) {
    res.status(404).json({ message: "找不到指定商品。" });
    return;
  }

  const contentTypeHeader = req.headers["content-type"];
  const contentType = Array.isArray(contentTypeHeader)
    ? contentTypeHeader[0]
    : contentTypeHeader || "";
  const rawBody = (req as RawBodyRequest).rawBody;

  if (!rawBody?.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "沒有收到輪播圖片。");
  }

  const image = await uploadProductImageToLsky({
    image: Buffer.from(rawBody),
    declaredType: contentType,
  });
  const { result } = await updateProductsWorkflow(req.scope).run({
    input: {
      products: [
        {
          id: productId,
          metadata: {
            ...getMetadata(product.metadata),
            featured_hero_image_url: image.url,
          },
        },
      ],
    },
  });

  res.status(201).json({
    image,
    product: result.find((item) => item.id === productId),
  });
}
