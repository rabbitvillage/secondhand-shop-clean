import assert from "node:assert/strict";
import test from "node:test";

import {
  createLauncherServer,
  probeService,
  services,
} from "../server.mjs";

const listen = async (server) => {
  await new Promise((resolveReady, rejectReady) => {
    server.once("error", rejectReady);
    server.listen(0, "127.0.0.1", () => {
      server.off("error", rejectReady);
      resolveReady();
    });
  });
  const address = server.address();
  return `http://127.0.0.1:${address.port}`;
};

const close = (server) =>
  new Promise((resolveClosed, rejectClosed) => {
    server.close((error) => (error ? rejectClosed(error) : resolveClosed()));
  });

test("服務台提供首頁與三個服務狀態", async (context) => {
  const requestedUrls = [];
  const server = createLauncherServer({
    fetchImplementation: async (url) => {
      requestedUrls.push(url);
      return new Response(null, { status: 200 });
    },
  });
  context.after(() => close(server));
  const baseUrl = await listen(server);

  const pageResponse = await fetch(baseUrl);
  const page = await pageResponse.text();
  assert.equal(pageResponse.status, 200);
  assert.match(page, /本機服務台/);
  assert.match(page, /資料匯入工具/);
  const visibleText = page
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  assert.doesNotMatch(visibleText, /[A-Za-z]{2,}/);

  const statusResponse = await fetch(`${baseUrl}/api/services`);
  const payload = await statusResponse.json();
  assert.equal(statusResponse.status, 200);
  assert.equal(payload.services.length, 3);
  assert.equal(payload.services.every((service) => service.available), true);
  assert.deepEqual(requestedUrls, services.map((service) => service.probeUrl));
});

test("服務台提供業主操作手冊與獨立樣式", async (context) => {
  const server = createLauncherServer();
  context.after(() => close(server));
  const baseUrl = await listen(server);

  const guideResponse = await fetch(`${baseUrl}/guide`);
  const guide = await guideResponse.text();
  assert.equal(guideResponse.status, 200);
  assert.match(guide, /業主操作手冊/);
  assert.match(guide, /進站、選物、購物、結帳/);
  assert.match(guide, /售後保證的建議邏輯/);
  assert.match(guide, /首筆實單成立後需回頭重驗列表與詳情頁/);
  assert.match(guide, /\/done 訂單編號/);
  assert.match(guide, /案件管理/);
  assert.match(guide, /主動推播給店主/);
  assert.match(guide, /商品類型」上架時會自動掛上「衣物分類/);

  const styleResponse = await fetch(`${baseUrl}/guide.css`);
  assert.equal(styleResponse.status, 200);
  assert.match(styleResponse.headers.get("content-type"), /text\/css/);

  const scriptResponse = await fetch(`${baseUrl}/guide.js`);
  assert.equal(scriptResponse.status, 200);
  assert.match(scriptResponse.headers.get("content-type"), /text\/javascript/);
});

test("服務無法連線時回報未啟動", async () => {
  const result = await probeService(services[0], async () => {
    throw new Error("connection refused");
  });

  assert.equal(result.available, false);
  assert.equal(result.statusCode, null);
});

test("未知路徑回報找不到頁面", async (context) => {
  const server = createLauncherServer();
  context.after(() => close(server));
  const baseUrl = await listen(server);

  const response = await fetch(`${baseUrl}/missing`);
  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), { message: "找不到頁面。" });
});
