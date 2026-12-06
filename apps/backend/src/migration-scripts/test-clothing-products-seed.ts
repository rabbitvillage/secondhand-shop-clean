import { MedusaContainer } from "@medusajs/framework";
import {
  ContainerRegistrationKeys,
  MedusaError,
  ProductStatus,
} from "@medusajs/framework/utils";
import {
  createInventoryLevelsWorkflow,
  createProductsWorkflow,
} from "@medusajs/medusa/core-flows";

type CategoryName = "Outerwear" | "Tops" | "Bottoms";

const categoryAliases: Record<CategoryName, string[]> = {
  Outerwear: ["外套", "Outerwear"],
  Tops: ["上身", "Tops"],
  Bottoms: ["下身", "Bottoms"],
};

type TestClothingProduct = {
  title: string;
  handle: string;
  category: CategoryName;
  description: string;
  material: string;
  weight: number;
  image: string;
  sku: string;
  eurPrice: number;
  usdPrice: number;
  condition: string;
  measurements: string;
  color: string;
  flaws: string;
};

const testClothingProducts: TestClothingProduct[] = [
  {
    title: "煙灰羊毛短大衣",
    handle: "test-smoke-gray-wool-short-coat",
    category: "Outerwear",
    description:
      "煙灰色短版羊毛大衣，俐落翻領與微寬肩線讓輪廓保持端正。中等厚度適合秋冬分層穿著，兩側口袋與深色鈕扣皆可正常使用。布面僅有自然使用痕跡，詳細尺寸與瑕疵請見衣物細節。",
    material: "羊毛混紡",
    weight: 860,
    image: "01-smoke-gray-wool-short-coat.jpg",
    sku: "TEST-CLOTHING-001",
    eurPrice: 62,
    usdPrice: 68,
    condition: "保存良好，布面平整且結構完整",
    measurements: "肩寬 45 公分；胸寬 54 公分；袖長 58 公分；衣長 68 公分",
    color: "煙灰色",
    flaws: "右袖口有輕微摩擦痕，近看才會發現",
  },
  {
    title: "橄欖綠軍裝外套",
    handle: "test-olive-field-jacket",
    category: "Outerwear",
    description:
      "橄欖綠棉質軍裝外套，四個翻蓋口袋提供充足收納，腰部可微調鬆緊。布料厚實但不僵硬，適合換季時搭配襯衫或薄針織。整體褪色均勻，呈現自然耐看的二手質感。",
    material: "棉質斜紋布",
    weight: 740,
    image: "02-olive-field-jacket.jpg",
    sku: "TEST-CLOTHING-002",
    eurPrice: 54,
    usdPrice: 59,
    condition: "狀況良好，五金與口袋功能正常",
    measurements: "肩寬 47 公分；胸寬 56 公分；袖長 60 公分；衣長 72 公分",
    color: "橄欖綠",
    flaws: "口袋邊緣與袖肘處有均勻褪色",
  },
  {
    title: "靛藍工裝外套",
    handle: "test-indigo-chore-jacket",
    category: "Outerwear",
    description:
      "靛藍工裝外套採寬鬆直身剪裁，三個貼袋與深色鈕扣保留簡潔實用的外觀。棉帆布已因穿著而變得柔軟，適合日常疊穿且活動自在。縫線與袋口仍牢固，色落集中在接縫與袖肘位置。",
    material: "棉質帆布",
    weight: 690,
    image: "03-indigo-chore-jacket.jpg",
    sku: "TEST-CLOTHING-003",
    eurPrice: 49,
    usdPrice: 54,
    condition: "狀況良好，布料已穿得柔軟",
    measurements: "肩寬 48 公分；胸寬 58 公分；袖長 61 公分；衣長 70 公分",
    color: "靛藍色",
    flaws: "接縫與兩側袖肘有自然色落，沒有破損",
  },
  {
    title: "焦糖燈芯絨夾克",
    handle: "test-caramel-corduroy-jacket",
    category: "Outerwear",
    description:
      "焦糖色燈芯絨夾克以短版輪廓搭配雙胸袋，適合與高腰下身一起穿著。細坑條布面在光線下呈現柔和層次，內裡與鈕扣均保持完整。領口邊緣略有使用痕跡，但不影響整體外觀與穿著。",
    material: "棉質燈芯絨",
    weight: 610,
    image: "04-caramel-corduroy-jacket.jpg",
    sku: "TEST-CLOTHING-004",
    eurPrice: 46,
    usdPrice: 51,
    condition: "整體良好，坑條清楚且鈕扣完整",
    measurements: "肩寬 46 公分；胸寬 55 公分；袖長 59 公分；衣長 64 公分",
    color: "焦糖棕色",
    flaws: "領口折線有輕微磨白，左袖口有一小處壓痕",
  },
  {
    title: "深藍連帽防風外套",
    handle: "test-navy-hooded-windbreaker",
    category: "Outerwear",
    description:
      "深藍色連帽防風外套，輕量尼龍布料便於收納，也能應付日常微風與短暫細雨。拉鍊、彈性袖口與兩側斜袋皆可正常使用，版型偏寬鬆。表面只有收納形成的細微皺褶，沒有明顯污漬。",
    material: "尼龍",
    weight: 330,
    image: "05-navy-hooded-windbreaker.jpg",
    sku: "TEST-CLOTHING-005",
    eurPrice: 38,
    usdPrice: 42,
    condition: "保存良好，拉鍊與鬆緊帶功能正常",
    measurements: "肩寬 48 公分；胸寬 59 公分；袖長 62 公分；衣長 71 公分",
    color: "深海軍藍",
    flaws: "前身有少量收納皺痕，左口袋邊緣略微泛白",
  },
  {
    title: "燕麥色長版針織外套",
    handle: "test-oatmeal-long-knit-cardigan",
    category: "Outerwear",
    description:
      "燕麥色長版針織外套採開襟設計，柔軟落肩與兩個大口袋營造自然垂墜感。長度約至膝上，適合在室內或涼爽天氣作為輕便外層。針目完整且沒有勾紗，袖口僅有少量正常起毛。",
    material: "羊毛混紡針織",
    weight: 640,
    image: "06-oatmeal-long-knit-cardigan.jpg",
    sku: "TEST-CLOTHING-006",
    eurPrice: 44,
    usdPrice: 48,
    condition: "狀況良好，針目完整且垂墜自然",
    measurements: "肩寬 44 公分；胸寬 56 公分；袖長 60 公分；衣長 91 公分",
    color: "燕麥米色",
    flaws: "兩側袖口有少量起毛，沒有破洞或勾紗",
  },
  {
    title: "米白亞麻襯衫",
    handle: "test-ivory-linen-shirt",
    category: "Tops",
    description:
      "米白色亞麻襯衫具有自然布紋與柔軟垂墜感，寬鬆剪裁適合單穿或作為薄外罩。前襟鈕扣與胸前口袋皆完整，洗滌後形成的細微皺褶屬於材質特性。下擺附近有一個極淡小點，穿著時不明顯。",
    material: "亞麻混紡",
    weight: 270,
    image: "07-ivory-linen-shirt.jpg",
    sku: "TEST-CLOTHING-007",
    eurPrice: 34,
    usdPrice: 37,
    condition: "狀況良好，布料柔軟且沒有變形",
    measurements: "肩寬 43 公分；胸寬 54 公分；袖長 59 公分；衣長 70 公分",
    color: "米白色",
    flaws: "右側下擺有一個極淡小點，約兩毫米",
  },
  {
    title: "酒紅針織開襟衫",
    handle: "test-burgundy-knit-cardigan",
    category: "Tops",
    description:
      "酒紅色針織開襟衫以簡潔深領與同色鈕扣呈現沉穩外觀，適合日常分層搭配。中等針距兼具柔軟度與保暖性，羅紋袖口和下擺仍保有彈性。右袖口有輕微起毛，其餘部位沒有明顯瑕疵。",
    material: "羊毛混紡針織",
    weight: 420,
    image: "08-burgundy-knit-cardigan.jpg",
    sku: "TEST-CLOTHING-008",
    eurPrice: 36,
    usdPrice: 40,
    condition: "保存良好，羅紋與鈕扣皆完整",
    measurements: "肩寬 42 公分；胸寬 52 公分；袖長 57 公分；衣長 63 公分",
    color: "酒紅色",
    flaws: "右袖口有少量起毛，沒有勾紗或破洞",
  },
  {
    title: "墨綠高領毛衣",
    handle: "test-forest-green-turtleneck-sweater",
    category: "Tops",
    description:
      "墨綠色高領毛衣採寬鬆落肩版型，粗針織紋理帶來溫暖厚實的視覺感受。高領可以反摺，袖口與下擺羅紋仍有良好彈性。左側縫線附近有一小段補針，已固定完整且不影響穿著。",
    material: "羔羊毛混紡",
    weight: 560,
    image: "09-forest-green-turtleneck-sweater.jpg",
    sku: "TEST-CLOTHING-009",
    eurPrice: 42,
    usdPrice: 46,
    condition: "狀況良好，厚度與彈性維持完整",
    measurements: "肩寬 48 公分；胸寬 57 公分；袖長 55 公分；衣長 65 公分",
    color: "墨綠色",
    flaws: "左側縫線有約一公分補針，已牢固修復",
  },
  {
    title: "淺藍牛津襯衫",
    handle: "test-pale-blue-oxford-shirt",
    category: "Tops",
    description:
      "淺藍色牛津襯衫使用結實棉布與釦領設計，輪廓清爽且適合日常穿著。布料經過多次洗滌後觸感柔和，前襟、袖口與胸袋功能均正常。領尖和袖口略有自然柔化，沒有污漬或破損。",
    material: "牛津棉布",
    weight: 310,
    image: "10-pale-blue-oxford-shirt.jpg",
    sku: "TEST-CLOTHING-010",
    eurPrice: 32,
    usdPrice: 35,
    condition: "狀況良好，布料乾淨且版型穩定",
    measurements: "肩寬 44 公分；胸寬 55 公分；袖長 61 公分；衣長 73 公分",
    color: "淺霧藍色",
    flaws: "領尖與袖口有輕微柔化，沒有明顯磨白",
  },
  {
    title: "芥末黃刷毛大學衫",
    handle: "test-mustard-brushed-sweatshirt",
    category: "Tops",
    description:
      "芥末黃色刷毛大學衫沒有印花，簡單圓領與寬鬆身形適合休閒搭配。內側刷毛柔軟，領口、袖口與下擺的羅紋都保持完整。領圍有輕微均勻褪色，呈現自然洗舊感。",
    material: "刷毛棉布",
    weight: 480,
    image: "11-mustard-brushed-sweatshirt.jpg",
    sku: "TEST-CLOTHING-011",
    eurPrice: 30,
    usdPrice: 33,
    condition: "狀況良好，刷毛柔軟且羅紋有彈性",
    measurements: "肩寬 50 公分；胸寬 58 公分；袖長 59 公分；衣長 68 公分",
    color: "芥末黃色",
    flaws: "領圍有輕微均勻褪色，沒有局部污漬",
  },
  {
    title: "黑白條紋長袖上衣",
    handle: "test-black-ivory-striped-top",
    category: "Tops",
    description:
      "黑色與米白色橫條長袖上衣採寬領與直身剪裁，單穿即可呈現清楚層次。棉質針織柔軟親膚，條紋接線大致整齊且下擺沒有變形。右袖口內側有一小處補針，外觀不明顯。",
    material: "棉質針織布",
    weight: 290,
    image: "12-black-ivory-striped-top.jpg",
    sku: "TEST-CLOTHING-012",
    eurPrice: 28,
    usdPrice: 31,
    condition: "保存良好，布面乾淨且條紋清楚",
    measurements: "肩寬 47 公分；胸寬 55 公分；袖長 56 公分；衣長 66 公分",
    color: "黑色與米白色",
    flaws: "右袖口內側有約半公分補針，外側不明顯",
  },
  {
    title: "淡紫短袖開領襯衫",
    handle: "test-muted-lavender-camp-shirt",
    category: "Tops",
    description:
      "淡紫色短袖開領襯衫使用柔軟棉布，寬鬆直身剪裁適合溫暖季節穿著。開領、單胸袋與直下擺構成簡潔休閒輪廓，鈕扣均可正常開合。肩線有些微均勻褪色，沒有明顯污漬。",
    material: "棉質平織布",
    weight: 230,
    image: "13-muted-lavender-camp-shirt.jpg",
    sku: "TEST-CLOTHING-013",
    eurPrice: 31,
    usdPrice: 34,
    condition: "狀況良好，布料柔軟且鈕扣完整",
    measurements: "肩寬 49 公分；胸寬 58 公分；袖長 24 公分；衣長 71 公分",
    color: "淡灰紫色",
    flaws: "兩側肩線有輕微均勻褪色，無破損",
  },
  {
    title: "卡其打褶寬褲",
    handle: "test-khaki-pleated-wide-trousers",
    category: "Bottoms",
    description:
      "卡其色打褶寬褲以高腰、雙褶與寬直褲管形成俐落輪廓，行走時保有充足活動空間。斜紋棉布厚度適中，腰頭、拉鍊與口袋皆可正常使用。褲腳留有淡淡摺痕，布面沒有明顯污漬。",
    material: "棉質斜紋布",
    weight: 510,
    image: "14-khaki-pleated-wide-trousers.jpg",
    sku: "TEST-CLOTHING-014",
    eurPrice: 39,
    usdPrice: 43,
    condition: "狀況良好，腰頭與拉鍊功能正常",
    measurements:
      "腰寬 38 公分；褲襠 34 公分；大腿寬 35 公分；褲內長 72 公分；總長 103 公分",
    color: "淺卡其色",
    flaws: "兩側褲腳有淡淡摺痕，清潔後仍略可見",
  },
  {
    title: "深灰羊毛西裝褲",
    handle: "test-charcoal-wool-tailored-trousers",
    category: "Bottoms",
    description:
      "深灰色羊毛西裝褲採中腰直筒剪裁，褲線清楚且整體垂墜平順。細緻混紡布料適合通勤或較正式的日常搭配，腰頭與口袋結構完整。臀部布面因正常穿著帶有極輕微光澤，遠看不明顯。",
    material: "羊毛混紡斜紋布",
    weight: 430,
    image: "15-charcoal-wool-tailored-trousers.jpg",
    sku: "TEST-CLOTHING-015",
    eurPrice: 43,
    usdPrice: 47,
    condition: "保存良好，褲線與內裡完整",
    measurements: "腰寬 39 公分；褲襠 30 公分；褲內長 74 公分；褲腳寬 22 公分",
    color: "炭灰色",
    flaws: "臀部布面有極輕微穿著光澤，無起毛或破損",
  },
  {
    title: "水洗藍直筒牛仔褲",
    handle: "test-washed-blue-straight-jeans",
    category: "Bottoms",
    description:
      "水洗藍直筒牛仔褲使用中磅丹寧布，腰臀線條自然，褲管從大腿至褲腳維持穩定寬度。五口袋與拉鍊功能正常，膝部和前襠有均勻自然色落。褲腳沒有明顯磨破，適合日常重複穿著。",
    material: "棉質丹寧布",
    weight: 680,
    image: "16-washed-blue-straight-jeans.jpg",
    sku: "TEST-CLOTHING-016",
    eurPrice: 45,
    usdPrice: 49,
    condition: "狀況良好，丹寧布仍有足夠厚度",
    measurements: "腰寬 40 公分；褲襠 31 公分；褲內長 75 公分；褲腳寬 21 公分",
    color: "水洗中藍色",
    flaws: "膝部與前襠有自然色落，右後袋角落略微磨白",
  },
  {
    title: "軍綠棉質工作褲",
    handle: "test-army-green-work-pants",
    category: "Bottoms",
    description:
      "軍綠色棉質工作褲採寬鬆直筒剪裁，側邊工具袋與補強膝片兼具機能和輪廓感。耐磨布料已穿得較柔軟，腰頭、鈕扣與所有口袋皆可正常使用。袋口周圍有自然褪色，沒有結構性損傷。",
    material: "棉質抗撕裂布",
    weight: 590,
    image: "17-army-green-work-pants.jpg",
    sku: "TEST-CLOTHING-017",
    eurPrice: 41,
    usdPrice: 45,
    condition: "狀況良好，補強部位與車線牢固",
    measurements: "腰寬 41 公分；褲襠 33 公分；褲內長 73 公分；褲腳寬 24 公分",
    color: "軍綠色",
    flaws: "前袋與側袋邊緣有均勻褪色，沒有破洞",
  },
  {
    title: "黑色亞麻中長裙",
    handle: "test-black-linen-midi-skirt",
    category: "Bottoms",
    description:
      "黑色亞麻中長裙採高腰與自然傘狀剪裁，裙身保有足夠份量但不顯厚重。兩側隱藏口袋可正常使用，布料垂墜並帶有亞麻特有的細微紋理。下擺局部略微柔化，整體仍維持乾淨俐落。",
    material: "亞麻混紡",
    weight: 390,
    image: "18-black-linen-midi-skirt.jpg",
    sku: "TEST-CLOTHING-018",
    eurPrice: 37,
    usdPrice: 41,
    condition: "保存良好，裙身與腰頭沒有變形",
    measurements: "腰寬 34 公分；臀寬 52 公分；裙長 80 公分；下擺寬 92 公分",
    color: "黑色",
    flaws: "前側下擺有一小段布面柔化，沒有抽絲",
  },
  {
    title: "深棕燈芯絨長褲",
    handle: "test-dark-brown-corduroy-trousers",
    category: "Bottoms",
    description:
      "深棕色燈芯絨長褲採中腰直筒剪裁，細密坑條讓深色布面仍保有清楚質感。五口袋、腰頭與拉鍊皆完整，褲管寬度適合搭配靴款或休閒鞋。袋口附近的坑條稍微柔化，沒有明顯缺毛。",
    material: "棉質燈芯絨",
    weight: 620,
    image: "19-dark-brown-corduroy-trousers.jpg",
    sku: "TEST-CLOTHING-019",
    eurPrice: 40,
    usdPrice: 44,
    condition: "狀況良好，坑條完整且褲型穩定",
    measurements: "腰寬 39 公分；褲襠 30 公分；褲內長 73 公分；褲腳寬 21 公分",
    color: "深巧克力棕色",
    flaws: "前袋邊緣的坑條略微柔化，沒有破損",
  },
  {
    title: "霧藍鬆緊腰長裙",
    handle: "test-misty-blue-gathered-maxi-skirt",
    category: "Bottoms",
    description:
      "霧藍色鬆緊腰長裙以細褶形成寬鬆裙身，行走時能呈現自然擺動與柔和份量。棉質平織布透氣輕盈，兩側口袋與腰部彈性均保持良好。靠近後側下擺有一個極淡小點，正面穿著時不易看見。",
    material: "水洗棉質平織布",
    weight: 360,
    image: "20-misty-blue-gathered-maxi-skirt.jpg",
    sku: "TEST-CLOTHING-020",
    eurPrice: 35,
    usdPrice: 39,
    condition: "狀況良好，腰部彈性與裙身垂墜正常",
    measurements:
      "腰寬 33 至 44 公分；臀寬 60 公分；裙長 88 公分；下擺寬 105 公分",
    color: "霧藍色",
    flaws: "後側下擺附近有一個極淡小點，約三毫米",
  },
];

const DEFAULT_IMAGE_BASE_URL = "http://localhost:8000/images/test-products";

type ProductInventoryGraph = {
  variants?: Array<{
    inventory_items?: Array<{
      inventory_item_id?: string;
    }>;
  }>;
};

export default async function testClothingProductsSeed({
  container,
}: {
  container: MedusaContainer;
}) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const imageBaseUrl = (
    process.env.TEST_PRODUCT_IMAGE_HOST_URL || DEFAULT_IMAGE_BASE_URL
  ).replace(/\/$/, "");

  const [{ data: categories }, { data: shippingProfiles }] = await Promise.all([
    query.graph({
      entity: "product_category",
      fields: ["id", "name"],
    }),
    query.graph({
      entity: "shipping_profile",
      fields: ["id", "name"],
    }),
  ]);

  const [{ data: salesChannels }, { data: stockLocations }] = await Promise.all(
    [
      query.graph({
        entity: "sales_channel",
        fields: ["id", "name"],
      }),
      query.graph({
        entity: "stock_location",
        fields: ["id", "name"],
      }),
    ],
  );

  const categoryIds = new Map<CategoryName, string>();
  (Object.keys(categoryAliases) as CategoryName[]).forEach((categoryName) => {
    const category = categories.find((item) =>
      categoryAliases[categoryName].includes(item.name),
    );

    if (category) {
      categoryIds.set(categoryName, category.id);
    }
  });
  const missingCategories = (
    Object.keys(categoryAliases) as CategoryName[]
  ).filter((name) => !categoryIds.has(name));

  if (missingCategories.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Missing required product categories: ${missingCategories.join(", ")}`,
    );
  }

  const shippingProfile = shippingProfiles[0];
  const salesChannel = salesChannels.find(
    (channel) => channel.name === "Default Sales Channel",
  );
  const stockLocation = stockLocations.find(
    (location) => location.name === "Local Clothing Stock",
  );

  if (!shippingProfile || !salesChannel || !stockLocation) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "Initial store seed data is required before seeding test clothing products.",
    );
  }

  const handles = testClothingProducts.map((product) => product.handle);
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle"],
    filters: {
      handle: handles,
    },
  });
  const existingHandles = new Set(
    existingProducts.map((product) => product.handle),
  );
  const productsToCreate = testClothingProducts.filter(
    (product) => !existingHandles.has(product.handle),
  );

  if (!productsToCreate.length) {
    logger.info("All 20 test clothing products already exist. Nothing to do.");
    return;
  }

  logger.info(
    `Creating ${productsToCreate.length} Traditional Chinese test clothing products...`,
  );

  await createProductsWorkflow(container).run({
    input: {
      products: productsToCreate.map((product) => ({
        title: product.title,
        handle: product.handle,
        description: product.description,
        material: product.material,
        weight: product.weight,
        status: ProductStatus.PUBLISHED,
        shipping_profile_id: shippingProfile.id,
        category_ids: [categoryIds.get(product.category)!],
        metadata: {
          condition: product.condition,
          measurements: product.measurements,
          brand: "無品牌標示",
          color: product.color,
          flaws: product.flaws,
          source_note:
            "測試商品，圖片由人工智慧生成，僅供網站功能與版面驗證，非實際販售品。",
          test_data: true,
          generated_image: true,
          featured_hero_enabled: false,
        },
        images: [
          {
            url: `${imageBaseUrl}/${product.image}`,
          },
        ],
        options: [
          {
            title: "件數",
            values: ["單件"],
          },
        ],
        variants: [
          {
            title: "單件庫存",
            sku: product.sku,
            manage_inventory: true,
            options: {
              件數: "單件",
            },
            prices: [
              {
                amount: product.eurPrice,
                currency_code: "eur",
              },
              {
                amount: product.usdPrice,
                currency_code: "usd",
              },
            ],
          },
        ],
        sales_channels: [
          {
            id: salesChannel.id,
          },
        ],
      })),
    },
  });

  const { data: seededProducts } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "handle",
      "variants.id",
      "variants.inventory_items.inventory_item_id",
    ],
    filters: {
      handle: productsToCreate.map((product) => product.handle),
    },
  });
  const inventoryItemIds = (seededProducts as ProductInventoryGraph[])
    .flatMap((product) => product.variants || [])
    .flatMap((variant) => variant.inventory_items || [])
    .map((inventoryItem) => inventoryItem.inventory_item_id)
    .filter((id): id is string => Boolean(id));

  if (inventoryItemIds.length !== productsToCreate.length) {
    throw new MedusaError(
      MedusaError.Types.UNEXPECTED_STATE,
      `Expected ${productsToCreate.length} inventory items, found ${inventoryItemIds.length}.`,
    );
  }

  const { data: existingInventoryLevels } = await query.graph({
    entity: "inventory_level",
    fields: ["inventory_item_id", "location_id"],
    filters: {
      inventory_item_id: inventoryItemIds,
      location_id: stockLocation.id,
    },
  });
  const inventoryItemsWithLevels = new Set(
    existingInventoryLevels.map((level) => level.inventory_item_id),
  );
  const inventoryItemsWithoutLevels = inventoryItemIds.filter(
    (id) => !inventoryItemsWithLevels.has(id),
  );

  if (inventoryItemsWithoutLevels.length) {
    await createInventoryLevelsWorkflow(container).run({
      input: {
        inventory_levels: inventoryItemsWithoutLevels.map(
          (inventoryItemId) => ({
            inventory_item_id: inventoryItemId,
            location_id: stockLocation.id,
            stocked_quantity: 1,
          }),
        ),
      },
    });
  }

  logger.info(
    `Finished creating ${productsToCreate.length} test clothing products with one unit each.`,
  );
}
