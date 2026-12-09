import {createReadStream} from "node:fs";
import {stat} from "node:fs/promises";
import {createServer} from "node:http";
import path from "node:path";
import config from "../../test.config.js";

const root = path.resolve(import.meta.dirname, "../..");

export const baseUrl = `${config.protocol}://${config.host}:${config.port}`;

/** Test pages, and the bundle each one loads. */
export const testPages = {
  dev: {path: config.path.testDev, bundle: "test/dist/xspy.js", build: "pnpm build"},
  "dev-es5": {path: config.path.testDevEs5, bundle: "dist/xspy.es5.js", build: "pnpm build"},
  prod: {path: config.path.testProd, bundle: "dist/xspy.min.js", build: "pnpm build:prod"},
  "prod-es5": {path: config.path.testProdEs5, bundle: "dist/xspy.es5.min.js", build: "pnpm build:prod"},
};

/** Single files the test pages load from outside the served directories. */
const files = new Map([
  ["/node_modules/mocha/mocha.js", "node_modules/mocha/mocha.js"],
  ["/node_modules/mocha/mocha.css", "node_modules/mocha/mocha.css"],
  ["/node_modules/expect.js/index.js", "node_modules/expect.js/index.js"],
  ["/test.config.js", "test.config.js"],
]);
const directories = [config.path.dist, config.path.test];

const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
};

function send(res, status, contentType, body = ""){
  if(contentType){
    res.setHeader("Content-Type", contentType);
  }
  // Without Content-Length the response is chunked, and XHR progress events report lengthComputable: false.
  res.setHeader("Content-Length", Buffer.byteLength(body));
  res.writeHead(status);
  res.end(body);
}

function readBody(req){
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

const api = {
  [`GET ${config.path.api.normal}`]: (req, res) => {
    send(res, 200, "application/json; charset=utf-8", JSON.stringify({result: "normal"}));
  },
  [`GET ${config.path.api.timeout}`]: () => {
    // Never answers. stopServer() drops the connection.
  },
  [`GET ${config.path.api.validXml}`]: (req, res) => {
    send(res, 200, "text/xml; charset=utf-8", "<root><title>test</title></root>");
  },
  [`GET ${config.path.api.invalidXml}`]: (req, res) => {
    send(res, 200, "text/xml; charset=utf-8", "not-valid-xml");
  },
  [`GET ${config.path.api.auth}`]: (req, res) => {
    if(req.headers.authorization === "test-authorization"){
      send(res, 200, "text/html; charset=utf-8", "ok");
      return;
    }
    send(res, 401);
  },
  [`POST ${config.path.api.post}`]: async (req, res) => {
    const text = await readBody(req);
    let body = {};
    if((req.headers["content-type"] || "").startsWith("application/json")){
      try{
        body = JSON.parse(text);
      }
      catch{
        send(res, 400, "text/plain; charset=utf-8", "Invalid JSON");
        return;
      }
    }

    if(body !== null && typeof body === "object" && body.test === 1){
      send(res, 200, "application/json; charset=utf-8", JSON.stringify({test: true}));
      return;
    }
    send(res, 400, "application/json; charset=utf-8", JSON.stringify(body));
  },
};

/** Maps a URL path to a file under one of the served locations, or returns null. */
function resolveFile(pathname){
  if(files.has(pathname)){
    return path.join(root, files.get(pathname));
  }

  const directory = directories.find((dir) => pathname.startsWith(dir + "/"));
  if(!directory){
    return null;
  }

  const directoryPath = path.join(root, directory);
  const filePath = path.join(root, pathname);
  return filePath.startsWith(directoryPath + path.sep) ? filePath : null;
}

async function serveFile(res, pathname){
  const filePath = resolveFile(pathname);
  const stats = filePath && await stat(filePath).catch(() => null);
  if(!stats || !stats.isFile()){
    send(res, 404, "text/plain; charset=utf-8", "Not Found");
    return;
  }

  res.setHeader("Content-Type", contentTypes[path.extname(filePath)] || "application/octet-stream");
  res.setHeader("Content-Length", stats.size);
  createReadStream(filePath)
    .on("error", () => res.destroy())
    .pipe(res);
}

async function handle(req, res){
  // Keep browsers from answering API calls out of their cache.
  res.setHeader("Cache-Control", "no-cache");
  res.setHeader("Expires", "-1");

  let pathname;
  try{
    pathname = decodeURIComponent(new URL(req.url, baseUrl).pathname);
  }
  catch{
    send(res, 400, "text/plain; charset=utf-8", "Bad Request");
    return;
  }

  const route = api[`${req.method} ${pathname}`];
  if(route){
    await route(req, res);
    return;
  }

  if(req.method !== "GET"){
    send(res, 405, "text/plain; charset=utf-8", "Method Not Allowed");
    return;
  }
  await serveFile(res, pathname);
}

/** @returns {Promise<import("node:http").Server>} */
export function startServer(){
  const server = createServer((req, res) => {
    handle(req, res).catch((e) => {
      console.error(e);
      if(!res.headersSent){
        send(res, 500, "text/plain; charset=utf-8", "Internal Server Error");
      }
      else{
        res.destroy();
      }
    });
  });

  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(config.port, config.host, () => {
      server.off("error", reject);
      resolve(server);
    });
  });
}

/** Stops the server, dropping open connections such as the never-answered timeout request. */
export function stopServer(server){
  return new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections();
  });
}
