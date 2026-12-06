import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { assertProductUploadSecret } from "../../../product-upload/auth";
import { uploadProductImageToLsky } from "../../../product-upload/image-host";

type RawBodyRequest = MedusaRequest & { rawBody?: Buffer | Uint8Array };

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  assertProductUploadSecret(req);

  const contentTypeHeader = req.headers["content-type"];
  const contentType = Array.isArray(contentTypeHeader)
    ? contentTypeHeader[0]
    : contentTypeHeader || "";
  const rawBody = (req as RawBodyRequest).rawBody;

  if (!rawBody?.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "沒有收到商品圖片。",
    );
  }

  const image = await uploadProductImageToLsky({
    image: Buffer.from(rawBody),
    declaredType: contentType,
  });

  res.status(201).json({ image });
}
