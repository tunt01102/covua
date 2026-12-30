// What differs between the games that share this shell.
//
// One app carries them all: chess opens first and the others are a click away,
// each on its own origin (app://<host>), so their records never mix. A package
// whose package.json names one game (`boardGame`, written by electron-builder's
// extraMetadata) is that game alone.

export const PRODUCTS = {
  chess: {
    id: "chess",
    displayName: "Cờ Vua Chiến Binh",
    host: "covua",
    webDist: "dist",
    serviceType: "covua-chess",
    port: 8787,
    isolated: false,
  },
  xiangqi: {
    id: "xiangqi",
    displayName: "Cờ Tướng Chiến Binh",
    host: "cotuong",
    webDist: "dist-xiangqi",
    serviceType: "cotuong-lan",
    port: 8788,
    // Its engines run on several threads, which need a cross-origin isolated page.
    isolated: true,
  },
  go: {
    id: "go",
    displayName: "Cờ Vây Chiến Binh",
    host: "covay",
    webDist: "dist-go",
    serviceType: "covay-lan",
    port: 8789,
    isolated: true,
  },
  // The cube school: lessons, practice and examinations. Nobody plays it against anybody, so it has no LAN service.
  cube: {
    id: "cube",
    displayName: "Khối Vuông Chiến Binh",
    host: "cube",
    webDist: "dist-cube",
    serviceType: null,
    port: null,
    isolated: false,
  },
};

/** The game a page belongs to, by the host of its address; null for anything else. */
export function productOfHost(host) {
  return Object.values(PRODUCTS).find((product) => product.host === host) ?? null;
}

/** Where a game's built files are inside a package: chess keeps `web`, as it always had. */
export function resourceFolder(product, alone) {
  return alone || product.id === "chess" ? "web" : `web-${product.id}`;
}

export function productOf(id) {
  if (id === undefined || id === null || id === "") return PRODUCTS.chess;
  const product = Object.hasOwn(PRODUCTS, id) ? PRODUCTS[id] : null;
  if (!product) throw new Error(`Unknown boardGame "${id}"`);
  return product;
}
