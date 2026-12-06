import { MedusaContainer } from "@medusajs/framework";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  updateProductCategoriesWorkflow,
  updateProductsWorkflow,
  updateProductVariantsWorkflow,
  updateShippingOptionsWorkflow,
} from "@medusajs/medusa/core-flows";

type ProductRecord = {
  id: string;
  handle: string;
  metadata?: Record<string, unknown> | null;
  variants?: { id: string }[];
};

const productCopy: Record<
  string,
  {
    title: string;
    description: string;
    material: string;
    metadata: Record<string, unknown>;
  }
> = {
  "vintage-denim-jacket": {
    title: "復古水洗牛仔外套",
    description:
      "水洗藍復古牛仔外套採寬鬆直身剪裁，布料已穿得柔軟，接縫與袖口留有自然色落。保留前請查看衣況、平量尺寸與瑕疵說明。",
    material: "棉質丹寧布",
    metadata: {
      condition: "復古衣況良好，結構完整",
      measurements: "肩寬 48 公分／胸寬 58 公分／衣長 66 公分",
      brand: "無品牌標示",
      color: "水洗藍色",
      flaws: "右袖口有輕微磨損",
      source_note: "範例商品；正式上線前請將圖片網址替換為自有圖床網址。",
    },
  },
  "soft-linen-shirt": {
    title: "柔白亞麻襯衫",
    description:
      "柔白色二手亞麻襯衫具有輕盈垂墜感，寬鬆剪裁適合溫暖季節單穿或作為薄外罩。布面保留亞麻自然紋理，下擺附近有一處細小淡痕。",
    material: "亞麻混紡",
    metadata: {
      condition: "衣況良好，布料柔軟",
      measurements: "肩寬 43 公分／胸寬 54 公分／衣長 70 公分",
      brand: "工作室樣衣",
      color: "自然白色",
      flaws: "下擺附近有一處細小淡痕",
      source_note: "型別刻意留空，供後續分類規劃。",
    },
  },
  "wide-cotton-trousers": {
    title: "炭灰棉質寬褲",
    description:
      "炭灰色二手棉質寬褲採俐落寬直輪廓，斜紋布料厚度適中，適合日常重複穿著。口袋邊緣有自然褪色，其餘結構維持完整。",
    material: "棉質斜紋布",
    metadata: {
      condition: "衣況良好，腰頭與口袋完整",
      measurements: "腰寬 39 公分／褲襠 33 公分／褲內長 70 公分",
      brand: "典藏基本款",
      color: "炭灰色",
      flaws: "口袋邊緣有輕微褪色",
      source_note: "單件庫存商品，請勿複製為不同尺寸款式。",
    },
  },
  "printed-silk-scarf": {
    title: "印花真絲方巾",
    description:
      "小尺寸二手真絲方巾，適合繫在包款、領口或髮間作為點綴。布料輕盈、印花清楚，整體保存良好且沒有明顯瑕疵。",
    material: "真絲",
    metadata: {
      condition: "保存良好",
      measurements: "約 52 公分 × 52 公分",
      brand: "無品牌標示",
      color: "深藍色／米白色",
      flaws: "沒有明顯瑕疵",
      source_note: "第一版商店使用的配件範例商品。",
    },
  },
};

const categoryCopy: Record<string, string> = {
  Tops: "上身",
  Outerwear: "外套",
  Bottoms: "下身",
  Accessories: "配件",
};

const shippingCopy: Record<string, string> = {
  "Standard Shipping": "標準配送",
  "Express Shipping": "快速配送",
};

export default async function storefrontCopyZhHant({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const [{ data: products }, { data: categories }, { data: shippingOptions }] =
    await Promise.all([
      query.graph({
        entity: "product",
        fields: ["id", "handle", "metadata", "variants.id"],
        filters: { handle: Object.keys(productCopy) },
      }),
      query.graph({
        entity: "product_category",
        fields: ["id", "name"],
      }),
      query.graph({
        entity: "shipping_option",
        fields: ["id", "name"],
      }),
    ]);

  const productUpdates = (products as ProductRecord[])
    .map((product) => {
      const copy = productCopy[product.handle];

      if (!copy) {
        return null;
      }

      return {
        id: product.id,
        title: copy.title,
        description: copy.description,
        material: copy.material,
        metadata: {
          ...(product.metadata || {}),
          ...copy.metadata,
        },
      };
    })
    .filter((product): product is NonNullable<typeof product> =>
      Boolean(product),
    );

  if (productUpdates.length) {
    await updateProductsWorkflow(container).run({
      input: { products: productUpdates },
    });
  }

  const variantUpdates = (products as ProductRecord[]).flatMap((product) =>
    (product.variants || []).map((variant) => ({
      id: variant.id,
      title: "單件庫存",
    })),
  );

  if (variantUpdates.length) {
    await updateProductVariantsWorkflow(container).run({
      input: { product_variants: variantUpdates },
    });
  }

  for (const category of categories) {
    const name = categoryCopy[category.name];

    if (name) {
      await updateProductCategoriesWorkflow(container).run({
        input: {
          selector: { id: category.id },
          update: { name },
        },
      });
    }
  }

  const shippingUpdates = shippingOptions
    .map((option) => {
      const name = shippingCopy[option.name];
      return name ? { id: option.id, name } : null;
    })
    .filter((option): option is NonNullable<typeof option> => Boolean(option));

  if (shippingUpdates.length) {
    await updateShippingOptionsWorkflow(container).run({
      input: shippingUpdates,
    });
  }

  logger.info(
    `已更新 ${productUpdates.length} 件精選商品、${variantUpdates.length} 個款式與 ${shippingUpdates.length} 種配送方式的繁體中文文案。`,
  );
}
