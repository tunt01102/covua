/** Every line of a game's school has its clip, and the clip says the sentence the lesson now has. */
import { existsSync, statSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";
import { FIXED_LINES, VOICES, textHash, type VoiceManifest } from "../../../core/narration";

export function checkVoices(game: string, manifest: VoiceManifest): void {
  for (const lang of ["vi", "en"] as const) {
    it(`${lang}: every line is recorded, in the words it has today`, () => {
      expect(manifest.voices[lang]).toBe(VOICES[lang].id);
      for (const line of FIXED_LINES) {
        const clip = manifest.clips[lang][line.id];
        expect(clip, `${line.id} has no clip: run tools/voice/record.mjs --game ${game} --lang ${lang}`).toBeTruthy();
        expect(clip.hash, `${line.id} was reworded after it was recorded`).toBe(textHash(line.text[lang]));
        const file = path.resolve(import.meta.dirname, `../../../../games/${game}/public/voice/${lang}/${line.id}.mp3`);
        expect(existsSync(file) && statSync(file).size > 1000, file).toBe(true);
        expect(clip.seconds, line.id).toBeGreaterThan(0.3);
      }
      expect(Object.keys(manifest.clips[lang])).toHaveLength(FIXED_LINES.length);
    });
  }
}
