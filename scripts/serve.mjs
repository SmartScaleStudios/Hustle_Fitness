import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const rootArgument = process.argv[2] && !process.argv[2].startsWith("-") ? process.argv[2] : ".";
const webRoot = path.resolve(projectRoot, rootArgument);
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || "127.0.0.1";
const contentTypes = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".png": "image/png"
};
const allowedExtensions = new Set(Object.keys(contentTypes));

const server = createServer(async (request, response) => {
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  response.setHeader("X-Frame-Options", "DENY");
  response.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end("Method not allowed");
    return;
  }

  try {
    const requestPath = decodeURIComponent(new URL(request.url || "/", "http://localhost").pathname);
    const relativePath = requestPath === "/" ? "index.html" : requestPath.replace(/^\/+/, "");
    const segments = relativePath.split(/[\\/]+/);
    if (segments.some(segment => !segment || segment.startsWith(".") || segment === "..")) {
      response.writeHead(403).end("Forbidden");
      return;
    }

    const extension = path.extname(relativePath).toLowerCase();
    if (!allowedExtensions.has(extension)) {
      response.writeHead(404).end("Not found");
      return;
    }

    const filePath = path.resolve(webRoot, relativePath);
    if (filePath !== webRoot && !filePath.startsWith(`${webRoot}${path.sep}`)) {
      response.writeHead(403).end("Forbidden");
      return;
    }
    const fileInfo = await stat(filePath);
    if (!fileInfo.isFile()) throw new Error("Not a file");
    const body = await readFile(filePath);
    response.writeHead(200, { "Content-Type": contentTypes[extension], "Cache-Control": "no-cache" });
    response.end(request.method === "HEAD" ? undefined : body);
  } catch (error) {
    const status = error instanceof URIError ? 400 : 404;
    response.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" }).end(status === 400 ? "Bad request" : "Not found");
  }
});

server.listen(port, host, () => {
  console.log(`Hustle Fitness is running at http://${host}:${port}`);
});
