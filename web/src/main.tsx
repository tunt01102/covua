import { createRoot } from "react-dom/client";

// Fonts are bundled (no network at runtime - the game ships as an offline
// desktop app). Each face needs its `vietnamese` subset next to `latin`:
// Cormorant SC is the engraved display face, Crimson Pro the body face.
import "@fontsource/cormorant-sc/latin-500.css";
import "@fontsource/cormorant-sc/latin-600.css";
import "@fontsource/cormorant-sc/latin-700.css";
import "@fontsource/cormorant-sc/vietnamese-500.css";
import "@fontsource/cormorant-sc/vietnamese-600.css";
import "@fontsource/cormorant-sc/vietnamese-700.css";
import "@fontsource/crimson-pro/latin-400.css";
import "@fontsource/crimson-pro/latin-400-italic.css";
import "@fontsource/crimson-pro/latin-600.css";
import "@fontsource/crimson-pro/vietnamese-400.css";
import "@fontsource/crimson-pro/vietnamese-400-italic.css";
import "@fontsource/crimson-pro/vietnamese-600.css";
// Cinzel (Latin only) is kept solely for the a-h / 1-8 lettering that
// scene/textures.ts engraves on the board frame via canvas.
import "@fontsource/cinzel/latin-600.css";

import App from "./App.tsx";
import "./i18n";
import "./index.css";

// Canvas text only uses a web font that has already been loaded, so fetch
// the board-lettering face before the scene paints its frame texture.
try {
  void document.fonts?.load('600 16px "Cinzel"');
} catch {
  // Older engines: the lettering falls back to Georgia.
}

createRoot(document.getElementById("root")!).render(<App />);
