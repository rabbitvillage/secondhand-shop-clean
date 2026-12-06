import { cp, mkdir, rm } from "node:fs/promises";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const destination = resolve(root, "dist");

await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
await cp(resolve(root, "public"), resolve(destination, "public"), {
  recursive: true,
});
await cp(resolve(root, "server.mjs"), resolve(destination, "server.mjs"));

console.log("商品上架工作台建置完成。");
