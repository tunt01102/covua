// Installers for the board games that share this shell (Cờ Tướng, Cờ Vây).
// Chess keeps its own file, electron-builder.yml.
//
//   BOARD_GAME=xiangqi npx electron-builder --config electron-builder.games.cjs --mac dmg --universal
//   BOARD_GAME=xiangqi npx electron-builder --config electron-builder.games.cjs --win nsis --x64

const GAMES = {
  xiangqi: {
    appId: "com.covua.cotuong",
    name: "co-tuong-chien-binh",
    // ASCII on purpose: this names the .app bundle, the executable and the
    // installers. The Vietnamese name is the display name.
    productName: "Co Tuong Chien Binh",
    displayName: "Cờ Tướng Chiến Binh",
    description: "Cờ Tướng Chiến Binh - 3D xiangqi desktop app with same-Wi-Fi multiplayer.",
    service: "cotuong-lan",
    guid: "6a0d2c52-0a0e-4b0f-9c0c-3a5a0f6b7c11",
  },
  go: {
    appId: "com.covua.covay",
    name: "co-vay-chien-binh",
    productName: "Co Vay Chien Binh",
    displayName: "Cờ Vây Chiến Binh",
    description: "Cờ Vây Chiến Binh - 3D Go desktop app with same-Wi-Fi multiplayer.",
    service: "covay-lan",
    guid: "6a0d2c52-0a0e-4b0f-9c0c-3a5a0f6b7c12",
  },
};

const id = process.env.BOARD_GAME;
const game = GAMES[id];
if (!game) throw new Error(`Set BOARD_GAME to one of: ${Object.keys(GAMES).join(", ")}`);

module.exports = {
  appId: game.appId,
  productName: game.productName,
  copyright: "MIT licensed. Based on King's Gambit.",
  directories: { output: `dist-${id}`, buildResources: "build" },

  // `boardGame` tells the shell which game it is (src/products.js). The name
  // also gives each game its own data folder, so records never mix.
  extraMetadata: { boardGame: id, name: game.name, productName: game.productName, description: game.description },

  files: [
    "package.json",
    "src/**/*",
    {
      from: "../server",
      to: "server",
      filter: ["relay.js", "room.js", "boardRoom.js", "protocolConstants.js", "lanAddresses.js", "rules/*.js"],
    },
  ],
  extraResources: [{ from: `../web/dist-${id}`, to: "web", filter: ["**/*", "!**/.DS_Store"] }],

  asar: true,
  npmRebuild: false, // no native modules
  electronLanguages: ["en", "vi"],
  publish: null,

  mac: {
    target: [{ target: "dmg", arch: "universal" }],
    category: "public.app-category.board-games",
    icon: `../web/games/${id}/public/icon.png`,
    artifactName: `${game.productName}-\${version}-\${arch}.\${ext}`,
    minimumSystemVersion: "12.0",
    // No Apple Developer certificate: ad-hoc signature, no notarisation. Apple
    // Silicon refuses to run unsigned code, so this is the minimum that starts.
    identity: "-",
    hardenedRuntime: false,
    gatekeeperAssess: false,
    notarize: false,
    extendInfo: {
      // Display name only: overriding CFBundleName stops Electron at launch.
      CFBundleDisplayName: game.displayName,
      NSLocalNetworkUsageDescription: `${game.displayName} tìm và kết nối với người chơi khác trong cùng mạng Wi-Fi để chơi hai người. / Finds and connects to other players on the same Wi-Fi for two-player games.`,
      NSBonjourServices: [`_${game.service}._tcp`],
      LSApplicationCategoryType: "public.app-category.board-games",
    },
  },
  dmg: { title: game.productName, sign: false, writeUpdateInfo: false },

  win: {
    target: [{ target: "nsis", arch: "x64" }],
    icon: `../web/games/${id}/public/icon.png`,
    artifactName: `${game.productName}-\${version}-win-\${arch}.\${ext}`,
  },
  nsis: {
    oneClick: false,
    perMachine: false,
    allowToChangeInstallationDirectory: true,
    createDesktopShortcut: true,
    createStartMenuShortcut: true,
    shortcutName: game.displayName,
    uninstallDisplayName: game.displayName,
    guid: game.guid,
    // The installer talks to the player in Vietnamese or English.
    installerLanguages: ["vi_VN", "en_US"],
    language: "1066",
    unicode: true,
    deleteAppDataOnUninstall: false,
    differentialPackage: false,
  },
};
