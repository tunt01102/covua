import { describe, expect, it } from "vitest";

import { DIFFICULTIES } from "../ai/levels";
import { PIECE_VALUE, type PieceKind } from "../core/types";
import { en } from "../i18n/en";
import { vi } from "../i18n/vi";
import { DICTIONARIES, getLang, LANGS, pieceOfSide, setLang, t, tOr } from "../i18n";

const PIECE_KINDS = Object.keys(PIECE_VALUE) as PieceKind[];
const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("i18n dictionaries", () => {
  it("vi and en have exactly the same keys", () => {
    const viKeys = Object.keys(vi).sort();
    const enKeys = Object.keys(en).sort();
    expect(enKeys.filter((key) => !viKeys.includes(key))).toEqual([]);
    expect(viKeys.filter((key) => !enKeys.includes(key))).toEqual([]);
  });

  it("has no empty values", () => {
    for (const lang of LANGS) {
      const empty = Object.entries(DICTIONARIES[lang])
        .filter(([, value]) => typeof value !== "string" || value.trim().length === 0)
        .map(([key]) => `${lang}:${key}`);
      expect(empty).toEqual([]);
    }
  });

  it("uses the same placeholders in both languages", () => {
    const mismatched = Object.keys(vi).filter(
      (key) => placeholders(vi[key as keyof typeof vi]).join() !== placeholders(en[key as keyof typeof vi] ?? "").join(),
    );
    expect(mismatched).toEqual([]);
  });

  it("labels and describes every difficulty in both languages", () => {
    expect(DIFFICULTIES.length).toBe(5);
    for (const lang of LANGS) {
      const table = DICTIONARIES[lang] as Record<string, string>;
      for (const level of DIFFICULTIES) {
        expect(table[`difficulty.${level}`], `${lang} difficulty.${level}`).toBeTruthy();
        expect(table[`difficulty.${level}.note`], `${lang} difficulty.${level}.note`).toBeTruthy();
      }
    }
  });

  it("labels every piece kind and both sides in both languages", () => {
    expect(PIECE_KINDS.length).toBe(6);
    for (const lang of LANGS) {
      const table = DICTIONARIES[lang] as Record<string, string>;
      for (const kind of PIECE_KINDS) expect(table[`piece.${kind}`], `${lang} piece.${kind}`).toBeTruthy();
      for (const side of ["w", "b"]) expect(table[`side.${side}`], `${lang} side.${side}`).toBeTruthy();
    }
  });

  it("uses the agreed Vietnamese terms", () => {
    expect(vi["app.title"]).toBe("Cờ Vua Chiến Binh");
    expect(vi["piece.b"]).toBe("Tịnh");
    expect([vi["side.w"], vi["side.b"]]).toEqual(["Trắng", "Đen"]);
    expect(DIFFICULTIES.map((level) => vi[`difficulty.${level}`])).toEqual([
      "Mới bắt đầu",
      "Dễ",
      "Trung bình",
      "Khó",
      "Chuyên gia",
    ]);
  });
});

describe("i18n runtime", () => {
  it("defaults to Vietnamese, switches, fills variables and falls back", () => {
    expect(getLang()).toBe("vi");
    expect(pieceOfSide("n", "w")).toBe("Mã Trắng");
    expect(t("net.room", { code: "AB12C" })).toBe("PHÒNG AB12C");

    setLang("en");
    expect(getLang()).toBe("en");
    expect(pieceOfSide("n", "w")).toBe("White Knight");
    expect(tOr("era.rome.label", "fallback")).toBe("Imperial Rome");
    expect(tOr("era.atlantis.label", "Atlantis")).toBe("Atlantis");

    setLang("vi");
    expect(tOr("era.rome.label", "fallback")).toBe("Đế quốc La Mã");
  });
});
