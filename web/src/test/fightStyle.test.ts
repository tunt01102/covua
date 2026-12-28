import { describe, expect, it } from "vitest";

import { buildDuel } from "../core/duel";
import { DEFAULT_FIGHT_STYLE, FIGHT_STYLES, beastOf, fighterLook, parseFightStyle } from "../core/fightStyle";
import type { PieceKind } from "../core/types";
import { DICTIONARIES } from "../i18n";

const KINDS: PieceKind[] = ["p", "n", "b", "r", "q", "k"];

describe("fighting styles", () => {
  it("keeps the original style as the default, with every rank a soldier", () => {
    expect(DEFAULT_FIGHT_STYLE).toBe("warriors");
    for (const kind of KINDS) expect(fighterLook("warriors", kind)).toEqual({ body: "soldier", attack: "form" });
    for (const kind of KINDS) expect(beastOf("warriors", kind)).toBeNull();
  });

  it("warhost: every rank a living chess piece of metal, each with its own body and blow", () => {
    expect(fighterLook("warhost", "p")).toEqual({ body: "footman", attack: "form" });
    expect(fighterLook("warhost", "n")).toEqual({ body: "lancer", attack: "charge" });
    expect(fighterLook("warhost", "b")).toEqual({ body: "blademaster", attack: "rush" });
    expect(fighterLook("warhost", "r")).toEqual({ body: "bastion", attack: "cannon" });
    expect(fighterLook("warhost", "q")).toEqual({ body: "sorceress", attack: "barrage" });
    expect(fighterLook("warhost", "k")).toEqual({ body: "sovereign", attack: "form" });
  });

  it("builds every warhost body in code: no rank is left as the soldier's sculpt", () => {
    for (const kind of KINDS) expect(beastOf("warhost", kind)).toBe(fighterLook("warhost", kind).body);
  });

  it("gives the six ranks six different bodies", () => {
    const bodies = KINDS.map((kind) => fighterLook("warhost", kind).body);
    expect(new Set(bodies).size).toBe(6);
    expect(bodies).not.toContain("soldier");
  });

  it("reads a style from text and refuses anything else", () => {
    for (const style of FIGHT_STYLES) expect(parseFightStyle(style)).toBe(style);
    for (const junk of ["", "beasts", null, undefined, 3]) expect(parseFightStyle(junk)).toBeNull();
  });

  it("is named in both languages", () => {
    for (const lang of ["vi", "en"] as const) {
      const table = DICTIONARIES[lang] as Record<string, string>;
      expect(table["settings.fight"]).toBeTruthy();
      for (const style of FIGHT_STYLES) {
        expect(table[`settings.fight.${style}`], `${lang} ${style}`).toBeTruthy();
        expect(table[`settings.fight.${style}.note`], `${lang} ${style}`).toBeTruthy();
      }
    }
  });

  it("never touches the fight itself: a duel is planned without knowing the style", () => {
    // buildDuel takes no style, so both seats of a LAN game plan the same
    // fight whatever each of them has chosen to look at.
    expect(buildDuel.length).toBeLessThanOrEqual(4);
    const a = buildDuel({ kind: "r", color: "w" }, { kind: "b", color: "b" }, 7);
    const b = buildDuel({ kind: "r", color: "w" }, { kind: "b", color: "b" }, 7);
    expect(a).toEqual(b);
  });
});
