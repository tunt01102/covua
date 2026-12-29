// What differs between the games that share this shell.
//
// The packaged package.json says which game an app is (`boardGame`, written by
// electron-builder's extraMetadata). No such field means chess, the first one.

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
};

export function productOf(id) {
  if (id === undefined || id === null || id === "") return PRODUCTS.chess;
  const product = Object.hasOwn(PRODUCTS, id) ? PRODUCTS[id] : null;
  if (!product) throw new Error(`Unknown boardGame "${id}"`);
  return product;
}
