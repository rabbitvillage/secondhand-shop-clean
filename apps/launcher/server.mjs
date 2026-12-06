import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const moduleDirectory = fileURLToPath(new URL(".", import.meta.url));
const publicDirectory = resolve(moduleDirectory, "public");

const parsePort = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 65535
    ? parsed
    : fallback;
};

export const launcherPort = parsePort(
  process.env.LOCAL_LAUNCHER_PORT,
  7114
);

export const services = Object.freeze([
  {
    id: "storefront",
    name: "商店前台",
    port: 8000,
    href: "http://localhost:8000/dk",
    probeUrl: "http://127.0.0.1:8000/dk",
  },
  {
    id: "backend",
    name: "梅杜莎後台",
    port: 9000,
    href: "http://localhost:9000/app",
    probeUrl: "http://127.0.0.1:9000/health",
  },
  {
    id: "uploader",
    name: "資料匯入工具",
    port: 8100,
    href: "http://localhost:8100",
    probeUrl: "http://127.0.0.1:8100",
  },
]);

const securityHeaders = Object.freeze({
  "Content-Security-Policy":
    "default-src 'self'; base-uri 'none'; connect-src 'self'; form-action 'none'; frame-ancestors 'none'; img-src 'self'; script-src 'self'; style-src 'self'",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
});

const staticFiles = new Map([
  ["/", { file: "index.html", type: "text/html; charset=utf-8" }],
  ["/app.js", { file: "app.js", type: "text/javascript; charset=utf-8" }],
  ["/styles.css", { file: "styles.css", type: "text/css; charset=utf-8" }],
  ["/guide", { file: "guide.html", type: "text/html; charset=utf-8" }],
  ["/guide.html", { file: "guide.html", type: "text/html; charset=utf-8" }],
  ["/guide.js", { file: "guide.js", type: "text/javascript; charset=utf-8" }],
  ["/guide.css", { file: "guide.css", type: "text/css; charset=utf-8" }],
]);

const send = (response, statusCode, contentType, body, headers = {}) => {
  response.writeHead(statusCode, {
    ...securityHeaders,
    "Cache-Control": "no-store",
    "Content-Length": Buffer.byteLength(body),
    "Content-Type": contentType,
    ...headers,
  });
  response.end(body);
};

const sendJson = (response, statusCode, payload) => {
  send(
    response,
    statusCode,
    "application/json; charset=utf-8",
    JSON.stringify(payload)
  );
};

export const probeService = async (
  service,
  fetchImplementation = globalThis.fetch
) => {
  try {
    const probeResponse = await fetchImplementation(service.probeUrl, {
      headers: { Accept: "text/html, application/json;q=0.9" },
      redirect: "manual",
      signal: AbortSignal.timeout(4000),
    });
    const statusCode = probeResponse.status;

    return {
      id: service.id,
      name: service.name,
      port: service.port,
      href: service.href,
      available: statusCode >= 200 && statusCode < 500,
      statusCode,
    };
  } catch {
    return {
      id: service.id,
      name: service.name,
      port: service.port,
      href: service.href,
      available: false,
      statusCode: null,
    };
  }
};

const createRequestHandler = (fetchImplementation) => {
  return async (request, response) => {
    try {
      if (request.method !== "GET") {
        sendJson(response, 405, { message: "不支援這個請求方式。" });
        return;
      }

      const url = new URL(
        request.url || "/",
        `http://${request.headers.host || "localhost"}`
      );

      if (url.pathname === "/api/services") {
        const serviceStates = await Promise.all(
          services.map((service) => probeService(service, fetchImplementation))
        );
        sendJson(response, 200, {
          checkedAt: new Date().toISOString(),
          services: serviceStates,
        });
        return;
      }

      const staticFile = staticFiles.get(url.pathname);
      if (!staticFile) {
        sendJson(response, 404, { message: "找不到頁面。" });
        return;
      }

      const body = await readFile(resolve(publicDirectory, staticFile.file));
      send(response, 200, staticFile.type, body);
    } catch {
      if (response.headersSent) {
        response.destroy();
        return;
      }
      sendJson(response, 500, { message: "暫時無法取得本機服務狀態。" });
    }
  };
};

export const createLauncherServer = ({
  fetchImplementation = globalThis.fetch,
} = {}) => createServer(createRequestHandler(fetchImplementation));

export const startServer = async ({ port = launcherPort } = {}) => {
  const server = createLauncherServer();
  await new Promise((resolveReady, rejectReady) => {
    server.once("error", rejectReady);
    server.listen(port, "127.0.0.1", () => {
      server.off("error", rejectReady);
      resolveReady();
    });
  });
  console.log(`本機服務台已啟動：http://localhost:${port}`);
  return server;
};

const isMain =
  process.argv[1] &&
  pathToFileURL(resolve(process.argv[1])).href === import.meta.url;

if (isMain) {
  startServer();
}
