import { createRoot } from "react-dom/client";

// Fonts are bundled: the school ships inside an offline desktop app.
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
// Cinzel (Latin only) letters the turns: R, U', F2.
import "@fontsource/cinzel/latin-600.css";

import CubeApp from "../../src/cube/CubeApp";
import "../../src/i18n";
import "../../src/index.css";
import "../../src/ui/medieval.css";
import "../../src/cube/theme.css";

createRoot(document.getElementById("root")!).render(<CubeApp />);
