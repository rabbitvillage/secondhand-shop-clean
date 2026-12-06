import { MedusaError } from "@medusajs/framework/utils";
import {
  detectProductImage,
  uploadProductImageToLsky,
} from "../image-host";

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);

const environment = {
  LSKY_BASE_URL: "https://img.example.com",
  LSKY_API_TOKEN: "test-token",
  LSKY_PUBLIC_HOSTNAME: "img.example.com",
  LSKY_STRATEGY_ID: "2",
};

describe("LSKY Pro 商品圖床整合", () => {
  it("只接受宣告格式與內容相符的圖片", () => {
    expect(detectProductImage(jpeg, "image/jpeg")).toEqual({
      extension: "jpg",
      mimeType: "image/jpeg",
    });
    expect(() => detectProductImage(jpeg, "image/png")).toThrow(
      "只接受內容正確的 JPG、PNG 或 WebP 商品圖片",
    );
  });

  it("由後端攜帶權杖上傳並只回傳核准圖床網址", async () => {
    const fetchImplementation = jest.fn(async (_input, init) => {
      expect(init?.headers).toMatchObject({
        Accept: "application/json",
        Authorization: "Bearer test-token",
      });
      expect(init?.body).toBeInstanceOf(FormData);
      const form = init?.body as FormData;
      expect(form.get("file")).toBeInstanceOf(Blob);
      expect(form.get("strategy_id")).toBe("2");

      return new Response(
        JSON.stringify({
          status: true,
          message: "上傳成功",
          data: {
            key: "abc123",
            links: {
              url: "https://img.example.com/i/2026/07/17/example.jpg",
              thumbnail_url:
                "https://img.example.com/thumbnails/example-thumbnail.png",
            },
          },
        }),
        {
          status: 200,
          headers: { "content-type": "application/json" },
        },
      );
    }) as typeof fetch;

    await expect(
      uploadProductImageToLsky({
        image: jpeg,
        declaredType: "image/jpeg",
        fetchImplementation,
        environment,
      }),
    ).resolves.toEqual({
      url: "https://img.example.com/i/2026/07/17/example.jpg",
      thumbnailUrl:
        "https://img.example.com/thumbnails/example-thumbnail.png",
      key: "abc123",
    });
    expect(fetchImplementation).toHaveBeenCalledTimes(1);
  });

  it("拒絕圖床回傳其他主機的網址", async () => {
    const fetchImplementation = jest.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: true,
            data: { links: { url: "https://example.com/foreign.jpg" } },
          }),
          { status: 200 },
        ),
    ) as typeof fetch;

    await expect(
      uploadProductImageToLsky({
        image: jpeg,
        declaredType: "image/jpeg",
        fetchImplementation,
        environment,
      }),
    ).rejects.toThrow("未授權的商品圖片網址");
  });

  it("缺少權杖時不會發出圖床請求", async () => {
    const fetchImplementation = jest.fn() as typeof fetch;

    await expect(
      uploadProductImageToLsky({
        image: jpeg,
        declaredType: "image/jpeg",
        fetchImplementation,
        environment: { LSKY_BASE_URL: "https://img.example.com" },
      }),
    ).rejects.toBeInstanceOf(MedusaError);
    expect(fetchImplementation).not.toHaveBeenCalled();
  });
});
