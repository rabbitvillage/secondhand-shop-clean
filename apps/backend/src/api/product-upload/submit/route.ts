import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { assertProductUploadSecret } from "../../../product-upload/auth";
import { decodeProductSubmission } from "../../../product-upload/protobuf";
import { publishSubmittedProduct } from "../../../product-upload/publish";
import { validateProductSubmission } from "../../../product-upload/validation";

type RawBodyRequest = MedusaRequest & { rawBody?: Buffer | Uint8Array };

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  assertProductUploadSecret(req);

  const contentType = req.headers["content-type"] || "";
  if (!contentType.includes("application/x-protobuf")) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "商品上架入口只接受 Protocol Buffers 二進位封包。",
    );
  }

  const rawBody = (req as RawBodyRequest).rawBody;
  if (!rawBody?.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "沒有收到商品封包。",
    );
  }

  let decoded;
  try {
    decoded = decodeProductSubmission(new Uint8Array(rawBody));
  } catch {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "商品封包無法解析，請重新整理上架頁面後再試一次。",
    );
  }

  const submission = validateProductSubmission(decoded);
  const product = await publishSubmittedProduct(req.scope, submission);

  res.status(product.duplicate ? 200 : 201).json({
    message: product.duplicate
      ? "這筆商品先前已完成上架。"
      : "商品已完成自動上架。",
    product,
  });
}
