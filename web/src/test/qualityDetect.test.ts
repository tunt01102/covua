import { afterEach, describe, expect, it, vi } from "vitest";

import { detectQualityPreset } from "@/scene/quality";

/** What the machine says about itself, as the game reads it. */
function machine(renderer: string, cores = 8) {
  const gl = { getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 1 }), getParameter: () => renderer };
  vi.stubGlobal("window", { matchMedia: () => ({ matches: false }) });
  vi.stubGlobal("document", { createElement: () => ({ getContext: () => gl }) });
  vi.stubGlobal("navigator", { hardwareConcurrency: cores, deviceMemory: 8 });
}

afterEach(() => vi.unstubAllGlobals());

describe("the first guess of the picture quality", () => {
  it.each([
    "ANGLE (Microsoft, Microsoft Basic Render Driver (0x0000008C) Direct3D11 vs_5_0 ps_5_0, D3D11)",
    "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)",
  ])("draws lightly where the processor does the drawing: %s", (renderer) => {
    machine(renderer);
    expect(detectQualityPreset()).toBe("low");
  });

  it("does not take a real card for a weak one", () => {
    machine("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)");
    expect(detectQualityPreset()).toBe("ultra");
  });
});
