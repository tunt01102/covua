// Serves the built web game (web/dist) to the renderer over a privileged
// custom scheme: app://covua/...
//
// WHY NOT file://  - GLB fetches, the module Web Worker and BrowserRouter all
// need a real origin with absolute-path URLs. file:// gives none of that.
// WHY NOT loopback HTTP - the origin would include a port; a port clash would
// change the origin and silently drop localStorage (saved name, settings).
// A custom scheme has one stable origin and opens no listening socket.

import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";

export const APP_SCHEME = "app";
export const APP_HOST = "covua";
export const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;

/** Pass to protocol.registerSchemesAsPrivileged BEFORE app is ready. */
export const APP_SCHEME_PRIVILEGES = {
  scheme: APP_SCHEME,
  privileges: {
    standard: true, // real origin + relative/absolute URL resolution
    secure: true, // secure context (same as https/localhost in a browser)
    supportFetchAPI: true, // fetch() for GLB / audio
    stream: true, // <audio>/<video> streaming with Range requests
    codeCache: true, // V8 code cache for the JS bundle
  },
};

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".gif": "image/gif",
  ".ico": "image/x-icon",
  ".glb": "model/gltf-binary",
  ".gltf": "model/gltf+json",
  ".bin": "application/octet-stream",
  ".ktx2": "image/ktx2",
  ".hdr": "application/octet-stream",
  ".exr": "application/octet-stream",
  ".wasm": "application/wasm",
  ".mp3": "audio/mpeg",
  ".ogg": "audio/ogg",
  ".oga": "audio/ogg",
  ".wav": "audio/wav",
  ".m4a": "audio/mp4",
  ".aac": "audio/aac",
  ".flac": "audio/flac",
  ".webm": "video/webm",
  ".mp4": "video/mp4",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

function mimeFor(file) {
  return MIME[path.extname(file).toLowerCase()] ?? "application/octet-stream";
}

async function statFile(file) {
  try {
    const info = await stat(file);
    return info.isFile() ? info : null;
  } catch {
    return null;
  }
}

/** Parses a single-range `Range: bytes=a-b` header. Null = serve whole file. */
export function parseRange(header, size) {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (match[1] === "" && match[2] === "")) return "invalid";
  let start;
  let end;
  if (match[1] === "") {
    // suffix range: last N bytes
    const suffix = Number(match[2]);
    if (suffix === 0) return "invalid";
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] === "" ? size - 1 : Math.min(Number(match[2]), size - 1);
  }
  if (start > end || start >= size) return "invalid";
  return { start, end };
}

/**
 * Maps a request URL to a file under `root`. Returns null for anything that
 * would escape the root (path traversal) or is not our host.
 */
export function resolveRequestPath(root, requestUrl, host = APP_HOST) {
  let url;
  try {
    url = new URL(requestUrl);
  } catch {
    return null;
  }
  if (url.protocol !== `${APP_SCHEME}:` || url.host !== host) return null;
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    return null;
  }
  if (pathname.includes("\0")) return null;
  const file = path.resolve(root, `.${path.posix.normalize(`/${pathname}`)}`);
  if (file !== root && !file.startsWith(root + path.sep)) return null;
  return file;
}

/**
 * Builds the `protocol.handle` callback.
 * - known file            -> 200 (or 206 for a Range request)
 * - unknown, no extension -> index.html  (BrowserRouter deep link / reload)
 * - unknown, has extension-> 404         (a missing asset must fail loudly)
 *
 * `isolated` makes the page cross-origin isolated, which engines that run on
 * several threads need (SharedArrayBuffer).
 *
 * `shared` names top-level folders that another game's files hold for this one
 * (`sharedRoot`): the music and the speaking voice are the same in every game,
 * so a package with several games carries them once.
 */
export function createStaticHandler(rootDir, { host = APP_HOST, isolated = false, sharedRoot = null, shared = [] } = {}) {
  const root = path.resolve(rootDir);
  const indexFile = path.join(root, "index.html");
  const lent = sharedRoot ? path.resolve(sharedRoot) : null;

  return async function handle(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }

    let file = resolveRequestPath(root, request.url, host);
    if (!file) return new Response("Forbidden", { status: 403 });

    let info = file === root ? null : await statFile(file);
    if (!info && lent) {
      const [folder] = path.relative(root, file).split(path.sep);
      const other = shared.includes(folder) ? path.join(lent, path.relative(root, file)) : null;
      const found = other ? await statFile(other) : null;
      if (found) {
        file = other;
        info = found;
      }
    }
    if (!info) {
      if (path.extname(file) !== "") return new Response("Not found", { status: 404 });
      file = indexFile;
      info = await statFile(file);
      if (!info) return new Response("The game files are missing (web/dist).", { status: 500 });
    }

    const headers = {
      "content-type": mimeFor(file),
      "accept-ranges": "bytes",
      "x-content-type-options": "nosniff",
      // Vite fingerprints everything under /assets; the rest may change
      // between builds, so let Chromium revalidate (it is a local stat).
      "cache-control": file.includes(`${path.sep}assets${path.sep}`)
        ? "public, max-age=31536000, immutable"
        : "no-cache",
      "last-modified": info.mtime.toUTCString(),
      ...(isolated
        ? {
            "cross-origin-opener-policy": "same-origin",
            "cross-origin-embedder-policy": "require-corp",
            "cross-origin-resource-policy": "same-origin",
          }
        : {}),
    };

    const range = parseRange(request.headers.get("range"), info.size);
    if (range === "invalid") {
      return new Response(null, {
        status: 416,
        headers: { ...headers, "content-range": `bytes */${info.size}` },
      });
    }

    const start = range ? range.start : 0;
    const end = range ? range.end : info.size - 1;
    const length = info.size === 0 ? 0 : end - start + 1;
    headers["content-length"] = String(length);
    if (range) headers["content-range"] = `bytes ${start}-${end}/${info.size}`;

    const status = range ? 206 : 200;
    if (request.method === "HEAD" || length === 0) {
      return new Response(null, { status, headers });
    }
    const body = Readable.toWeb(createReadStream(file, { start, end }));
    return new Response(body, { status, headers });
  };
}
