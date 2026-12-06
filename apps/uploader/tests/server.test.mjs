import assert from "node:assert/strict";
import test from "node:test";
import {
  detectImageExtension,
  forwardProductImageToBackend,
  normalizeBasePath,
  signSession,
  stripBasePath,
  verifySession,
} from "../server.mjs";

test("正式上架工具可安全掛載在獨立路徑", () => {
  assert.equal(normalizeBasePath("upload-tool/"), "/upload-tool");
  assert.equal(
    stripBasePath("/upload-tool/api/session", "/upload-tool"),
    "/api/session",
  );
  assert.equal(stripBasePath("/upload-tool", "/upload-tool"), "");
  assert.equal(stripBasePath("/other", "/upload-tool"), null);
  assert.throws(() => normalizeBasePath("../upload-tool"));
});

test("登入工作階段只能由正確密鑰驗證且會到期", () => {
  const now = 1783692000000;
  const token = signSession("足夠長的測試密鑰", now);

  assert.equal(verifySession(token, "足夠長的測試密鑰", now + 1000), true);
  assert.equal(verifySession(token, "另一個密鑰", now + 1000), false);
  assert.equal(
    verifySession(token, "足夠長的測試密鑰", now + 9 * 60 * 60 * 1000),
    false,
  );
});

test("圖片內容必須與宣告格式一致", () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  assert.equal(detectImageExtension(jpeg, "image/jpeg"), ".jpg");
  assert.equal(detectImageExtension(png, "image/png"), ".png");
  assert.equal(detectImageExtension(jpeg, "image/png"), null);
});

test("圖片只由上架工具轉交後端且不攜帶圖床權杖", async () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0x00]);
  let received;
  const fetchImplementation = async (input, init) => {
    received = { input: input.toString(), init };
    return new Response(
      JSON.stringify({
        image: { url: "https://img.example.com/i/2026/07/17/example.jpg" },
      }),
      {
        status: 201,
        headers: { "content-type": "application/json" },
      },
    );
  };

  const result = await forwardProductImageToBackend({
    image: jpeg,
    declaredType: "image/jpeg",
    backendBaseUrl: "http://localhost:9000",
    sharedSecret: ["backend", "shared", "secret"].join("-"),
    fetchImplementation,
  });

  assert.equal(received.input, "http://localhost:9000/product-upload/images");
  assert.equal(received.init.method, "POST");
  assert.equal(received.init.headers["content-type"], "image/jpeg");
  assert.equal(
    received.init.headers["x-product-upload-secret"],
    "backend-shared-secret",
  );
  assert.deepEqual(received.init.body, jpeg);
  assert.equal(result.status, 201);
});
