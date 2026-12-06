import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { createReadStream } from "node:fs";
import { readFile, stat } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, join, normalize, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const loadLocalEnvironment = async () => {
  try {
    const content = await readFile(resolve(process.cwd(), ".env"), "utf8");
    for (const rawLine of content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith("#")) continue;
      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
      if (!match || process.env[match[1]] !== undefined) continue;
      let value = match[2].trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      process.env[match[1]] = value;
    }
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
};

await loadLocalEnvironment();

export const normalizeBasePath = (value = "") => {
  const trimmed = String(value).trim();
  if (!trimmed || trimmed === "/") return "";

  const normalized = `/${trimmed.replace(/^\/+|\/+$/g, "")}`;
  if (
    normalized.includes("//") ||
    !/^\/[A-Za-z0-9][A-Za-z0-9/_-]*$/.test(normalized)
  ) {
    throw new Error("PRODUCT_UPLOADER_BASE_PATH 格式不正確。");
  }
  return normalized;
};

export const stripBasePath = (pathname, basePath = "") => {
  if (!basePath) return pathname;
  if (pathname === basePath) return "";
  if (!pathname.startsWith(`${basePath}/`)) return null;
  return pathname.slice(basePath.length) || "/";
};

const moduleDirectory = fileURLToPath(new URL(".", import.meta.url));
const publicDirectory = join(moduleDirectory, "public");
const uploadDirectory = resolve(
  process.cwd(),
  process.env.PRODUCT_UPLOADER_UPLOAD_DIR || "data/uploads",
);
const backendUrl = process.env.MEDUSA_BACKEND_URL || "http://localhost:9000";
const port = Number(process.env.PRODUCT_UPLOADER_PORT || 8100);
const basePath = normalizeBasePath(process.env.PRODUCT_UPLOADER_BASE_PATH);
const cookieName = "product_uploader_session";
const sessionLifetimeMs = 8 * 60 * 60 * 1000;
const failedLogins = new Map();

const mimeTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
};

const safeEqual = (left, right) => {
  const leftBuffer = Buffer.from(left || "");
  const rightBuffer = Buffer.from(right || "");
  return (
    leftBuffer.length === rightBuffer.length &&
    timingSafeEqual(leftBuffer, rightBuffer)
  );
};

const base64url = (value) => Buffer.from(value).toString("base64url");

export const signSession = (secret, now = Date.now()) => {
  const payload = base64url(
    JSON.stringify({ expiresAt: now + sessionLifetimeMs, nonce: randomUUID() }),
  );
  const signature = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
};

export const verifySession = (token, secret, now = Date.now()) => {
  if (!token || !secret) return false;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return false;

  const expected = createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  if (!safeEqual(signature, expected)) return false;

  try {
    const decoded = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    );
    return Number.isSafeInteger(decoded.expiresAt) && decoded.expiresAt > now;
  } catch {
    return false;
  }
};

const parseCookies = (header = "") =>
  Object.fromEntries(
    header
      .split(";")
      .map((part) => part.trim().split("="))
      .filter(([key, value]) => key && value)
      .map(([key, value]) => [key, decodeURIComponent(value)]),
  );

const hasSession = (request) => {
  const token = parseCookies(request.headers.cookie)[cookieName];
  return verifySession(
    token,
    process.env.PRODUCT_UPLOADER_SESSION_SECRET || "",
  );
};

const securityHeaders = {
  "Content-Security-Policy":
    "default-src 'self'; img-src 'self' data: blob: http: https:; connect-src 'self'; style-src 'self'; script-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
};

const sendJson = (response, statusCode, payload, extraHeaders = {}) => {
  const body = Buffer.from(JSON.stringify(payload));
  response.writeHead(statusCode, {
    ...securityHeaders,
    "Cache-Control": "no-store",
    "Content-Length": body.length,
    "Content-Type": "application/json; charset=utf-8",
    ...extraHeaders,
  });
  response.end(body);
};

const readBody = async (request, limit) => {
  const chunks = [];
  let length = 0;

  for await (const chunk of request) {
    length += chunk.length;
    if (length > limit) {
      const error = new Error("請求內容過大。");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
};

const readJson = async (request, limit) => {
  try {
    const body = await readBody(request, limit);
    return JSON.parse(body.toString("utf8"));
  } catch (error) {
    if (error.statusCode) throw error;
    const invalid = new Error("送出的資料格式不正確。");
    invalid.statusCode = 400;
    throw invalid;
  }
};

const requireConfiguration = () => {
  const missing = [
    ["PRODUCT_UPLOADER_PASSWORD", process.env.PRODUCT_UPLOADER_PASSWORD],
    [
      "PRODUCT_UPLOADER_SESSION_SECRET",
      process.env.PRODUCT_UPLOADER_SESSION_SECRET,
    ],
    ["PRODUCT_UPLOAD_SHARED_SECRET", process.env.PRODUCT_UPLOAD_SHARED_SECRET],
  ].filter(([, value]) => !value);

  if (missing.length) {
    const error = new Error("上架服務尚未完成安全設定。");
    error.statusCode = 503;
    throw error;
  }
};

const requireSession = (request) => {
  if (!hasSession(request)) {
    const error = new Error("登入狀態已失效，請重新登入。");
    error.statusCode = 401;
    throw error;
  }
};

const requestAddress = (request) => request.socket.remoteAddress || "unknown";

const canTryLogin = (address, now = Date.now()) => {
  const record = failedLogins.get(address);
  if (!record || now - record.startedAt > 15 * 60 * 1000) {
    failedLogins.delete(address);
    return true;
  }
  return record.count < 5;
};

const recordFailedLogin = (address, now = Date.now()) => {
  const current = failedLogins.get(address);
  if (!current || now - current.startedAt > 15 * 60 * 1000) {
    failedLogins.set(address, { count: 1, startedAt: now });
  } else {
    current.count += 1;
  }
};

export const detectImageExtension = (buffer, declaredType) => {
  if (
    declaredType === "image/jpeg" &&
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return ".jpg";
  }

  if (
    declaredType === "image/png" &&
    buffer.length >= 8 &&
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  ) {
    return ".png";
  }

  if (
    declaredType === "image/webp" &&
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return ".webp";
  }

  return null;
};

const proxyBackend = async (path, options = {}) => {
  requireConfiguration();
  const response = await fetch(new URL(path, backendUrl), {
    ...options,
    headers: {
      "x-product-upload-secret": process.env.PRODUCT_UPLOAD_SHARED_SECRET,
      ...(options.headers || {}),
    },
  });
  const body = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    contentType: response.headers.get("content-type") || "application/json",
    body,
  };
};

export const forwardProductImageToBackend = async ({
  image,
  declaredType,
  backendBaseUrl = backendUrl,
  sharedSecret = process.env.PRODUCT_UPLOAD_SHARED_SECRET,
  fetchImplementation = globalThis.fetch,
}) => {
  if (!detectImageExtension(image, declaredType)) {
    const error = new Error("只接受 JPG、PNG 或 WebP 圖片。");
    error.statusCode = 400;
    throw error;
  }
  const normalizedType = declaredType.split(";", 1)[0].trim().toLowerCase();

  if (!sharedSecret) {
    const error = new Error("上架服務尚未完成安全設定。");
    error.statusCode = 503;
    throw error;
  }

  const response = await fetchImplementation(
    new URL("/product-upload/images", backendBaseUrl),
    {
      method: "POST",
      headers: {
        "content-type": normalizedType,
        "x-product-upload-secret": sharedSecret,
      },
      body: image,
    },
  );
  const body = Buffer.from(await response.arrayBuffer());

  return {
    status: response.status,
    contentType: response.headers.get("content-type") || "application/json",
    body,
  };
};

const handleApi = async (request, response, pathname) => {
  if (pathname === "/api/session" && request.method === "GET") {
    sendJson(response, 200, { authenticated: hasSession(request) });
    return true;
  }

  if (pathname === "/api/login" && request.method === "POST") {
    requireConfiguration();
    const address = requestAddress(request);
    if (!canTryLogin(address)) {
      sendJson(response, 429, { message: "嘗試次數過多，請稍後再試。" });
      return true;
    }

    const body = await readJson(request, 4096);
    if (
      !safeEqual(
        String(body.password || ""),
        process.env.PRODUCT_UPLOADER_PASSWORD,
      )
    ) {
      recordFailedLogin(address);
      sendJson(response, 401, { message: "密碼不正確。" });
      return true;
    }

    failedLogins.delete(address);
    const token = signSession(process.env.PRODUCT_UPLOADER_SESSION_SECRET);
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    sendJson(
      response,
      200,
      { authenticated: true },
      {
        "Set-Cookie": `${cookieName}=${encodeURIComponent(
          token,
        )}; Path=${basePath || "/"}; HttpOnly; SameSite=Strict; Max-Age=${Math.floor(
          sessionLifetimeMs / 1000,
        )}${secure}`,
      },
    );
    return true;
  }

  if (pathname === "/api/logout" && request.method === "POST") {
    sendJson(
      response,
      200,
      { authenticated: false },
      {
        "Set-Cookie": `${cookieName}=; Path=${basePath || "/"}; HttpOnly; SameSite=Strict; Max-Age=0`,
      },
    );
    return true;
  }

  if (pathname === "/api/schema" && request.method === "GET") {
    requireSession(request);
    const proxied = await proxyBackend("/product-upload/schema");
    response.writeHead(proxied.status, {
      ...securityHeaders,
      "Cache-Control": "no-store",
      "Content-Type": proxied.contentType,
    });
    response.end(proxied.body);
    return true;
  }

  if (pathname === "/api/images" && request.method === "POST") {
    requireSession(request);
    const body = await readJson(request, 12 * 1024 * 1024);
    const image = Buffer.from(String(body.data || ""), "base64");
    if (!image.length || image.length > 8 * 1024 * 1024) {
      const error = new Error("每張圖片必須小於 8MB。");
      error.statusCode = 400;
      throw error;
    }

    const extension = detectImageExtension(image, String(body.type || ""));
    if (!extension) {
      const error = new Error("只接受 JPG、PNG 或 WebP 圖片。");
      error.statusCode = 400;
      throw error;
    }

    const proxied = await forwardProductImageToBackend({
      image,
      declaredType: String(body.type || ""),
    });
    response.writeHead(proxied.status, {
      ...securityHeaders,
      "Cache-Control": "no-store",
      "Content-Type": proxied.contentType,
    });
    response.end(proxied.body);
    return true;
  }

  if (pathname === "/api/submit" && request.method === "POST") {
    requireSession(request);
    const body = await readBody(request, 1024 * 1024);
    const proxied = await proxyBackend("/product-upload/submit", {
      method: "POST",
      headers: { "content-type": "application/x-protobuf" },
      body,
    });
    response.writeHead(proxied.status, {
      ...securityHeaders,
      "Cache-Control": "no-store",
      "Content-Type": proxied.contentType,
    });
    response.end(proxied.body);
    return true;
  }

  return false;
};

const serveFile = async (response, filePath) => {
  const fileStat = await stat(filePath);
  if (!fileStat.isFile()) throw new Error("找不到檔案。");
  response.writeHead(200, {
    ...securityHeaders,
    "Cache-Control": "no-cache",
    "Content-Length": fileStat.size,
    "Content-Type":
      mimeTypes[extname(filePath).toLowerCase()] || "application/octet-stream",
  });
  createReadStream(filePath).pipe(response);
};

const handleRequest = async (request, response) => {
  try {
    const url = new URL(
      request.url || "/",
      `http://${request.headers.host || "localhost"}`,
    );
    const requestPath = stripBasePath(url.pathname, basePath);
    if (requestPath === null) {
      sendJson(response, 404, { message: "找不到頁面。" });
      return;
    }
    if (requestPath === "") {
      response.writeHead(308, {
        ...securityHeaders,
        "Cache-Control": "no-store",
        Location: `${basePath}/${url.search}`,
      });
      response.end();
      return;
    }

    if (requestPath.startsWith("/api/")) {
      if (!(await handleApi(request, response, requestPath))) {
        sendJson(response, 404, { message: "找不到指定功能。" });
      }
      return;
    }

    if (requestPath.startsWith("/uploads/")) {
      const filename = requestPath.slice("/uploads/".length);
      if (!/^[0-9a-f-]+\.(?:jpg|png|webp)$/.test(filename)) {
        sendJson(response, 404, { message: "找不到圖片。" });
        return;
      }
      await serveFile(response, join(uploadDirectory, filename));
      return;
    }

    const requestedPath =
      requestPath === "/" ? "index.html" : requestPath.slice(1);
    const normalizedPath = normalize(requestedPath).replace(
      /^(\.\.(?:[/\\]|$))+/,
      "",
    );
    const filePath = join(publicDirectory, normalizedPath);
    if (!filePath.startsWith(publicDirectory)) {
      sendJson(response, 404, { message: "找不到頁面。" });
      return;
    }
    await serveFile(response, filePath);
  } catch (error) {
    if (response.headersSent) {
      response.destroy();
      return;
    }
    const statusCode =
      error.statusCode || (error.code === "ENOENT" ? 404 : 500);
    sendJson(response, statusCode, {
      message:
        statusCode === 500
          ? "服務暫時無法完成操作，請稍後再試。"
          : error.message || "無法完成操作。",
    });
  }
};

export const startServer = async () => {
  const server = createServer(handleRequest);
  await new Promise((resolveReady) => server.listen(port, resolveReady));
  console.log(
    `商品上架工作台已啟動：http://localhost:${port}${basePath || "/"}`,
  );
  return server;
};

const isMain =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  startServer();
}
