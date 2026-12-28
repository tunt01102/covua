import { existsSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import manifestJson from "../assets/voiceManifest.json";
import { NameVoice, type ClipStore } from "../audio/nameVoice";
import { Narrator, type NarratorDeps } from "../audio/narrator";
import { LESSONS } from "../core/lessons";
import {
  FIXED_LINES,
  NAMED_IDS,
  PLACEHOLDER_NAME,
  PRAISES,
  REACTIONS,
  REACTION_IDS,
  VOICES,
  VOICE_LANGS,
  introId,
  namedKey,
  namedLines,
  reactionId,
  reactionText,
  rotate,
  speakableName,
  stepId,
  textHash,
  type VoiceLang,
  type VoiceManifest,
} from "../core/narration";

const manifest = manifestJson as VoiceManifest;
const voiceDir = join(dirname(fileURLToPath(import.meta.url)), "../../public/voice");

describe("narration: every line is recorded", () => {
  it("covers each lesson's opener, each step and each reaction", () => {
    const ids = new Set(FIXED_LINES.map((line) => line.id));
    expect(ids.size).toBe(FIXED_LINES.length);
    for (const lesson of LESSONS) {
      expect(ids.has(introId(lesson.id)), lesson.id).toBe(true);
      lesson.steps.forEach((_, index) => expect(ids.has(stepId(lesson.id, index)), `${lesson.id} step ${index + 1}`).toBe(true));
    }
    for (const id of REACTION_IDS) expect(ids.has(reactionId(id)), id).toBe(true);
    for (const line of FIXED_LINES) expect(line.id).toMatch(/^[a-zA-Z0-9.-]+$/);
  });

  it("is recorded in the voices that were asked for", () => {
    expect(manifest.voices.vi).toBe(VOICES.vi.id);
    expect(manifest.voices.en).toBe(VOICES.en.id);
    expect(VOICES.vi.label).toBe("Nữ · Bắc · Tin tức");
  });

  for (const lang of VOICE_LANGS) {
    it(`${lang}: each line has a clip that says exactly the current text`, () => {
      const clips = manifest.clips[lang];
      for (const line of FIXED_LINES) {
        const clip = clips[line.id];
        expect(clip, `${lang} ${line.id} has no clip: run tools/voice/record.mjs`).toBeTruthy();
        expect(clip.hash, `${lang} ${line.id} was reworded after it was recorded: run tools/voice/record.mjs`).toBe(textHash(line.text[lang]));
        const file = join(voiceDir, lang, `${line.id}.mp3`);
        expect(existsSync(file), file).toBe(true);
        expect(statSync(file).size, file).toBeGreaterThan(2000);
        // A clip far too short or too long for its text was cut off or padded with noise.
        const note = `${lang} ${line.id}: ${clip.seconds}s for ${line.text[lang].length} characters`;
        expect(clip.seconds, note).toBeGreaterThan(line.text[lang].length / 30);
        expect(clip.seconds, note).toBeLessThan(1.5 + line.text[lang].length / 6);
      }
      // No clip left behind for a line that no longer exists.
      const wanted = new Set(FIXED_LINES.map((line) => line.id));
      for (const id of Object.keys(clips)) expect(wanted.has(id), `${lang} ${id} is recorded but no longer said`).toBe(true);
    });
  }
});

describe("narration: saying the learner's name", () => {
  it("puts the name into greetings, praise and goodbyes", () => {
    expect(reactionText("hello", "vi", "Po")).toBe("Chào Po!");
    expect(reactionText("praise1", "vi", "Po")).toBe("Giỏi lắm, Po!");
    expect(reactionText("praise2", "vi", "Po")).toBe("Làm rất tốt, Po!");
    expect(reactionText("bye", "vi", "Po")).toBe("Tạm biệt, hẹn gặp Po ở bài tập tiếp theo!");
    expect(reactionText("hello", "en", "Po")).toBe("Hello, Po!");
    for (const lang of VOICE_LANGS) {
      for (const id of NAMED_IDS) expect(reactionText(id, lang, "Bé Na"), `${lang} ${id}`).toContain("Bé Na");
      for (const id of REACTION_IDS) expect(reactionText(id, lang, "Bé Na"), `${lang} ${id}`).not.toContain("{name}");
    }
    // Greeting, praise, "try again" and goodbye all have a version with the name.
    for (const id of ["hello", "hall", ...PRAISES, "retry1", "retry2", "done", "bye", "byeLast"] as const) expect(NAMED_IDS, id).toContain(id);
  });

  it("uses the plain line when there is no real name to say", () => {
    for (const name of [PLACEHOLDER_NAME, "", "   ", "123", null, undefined]) {
      expect(speakableName(name)).toBeNull();
      expect(reactionText("hello", "vi", name)).toBe(REACTIONS.hello.plain.vi);
      expect(namedLines("vi", name)).toEqual([]);
    }
    expect(speakableName("  Po  ")).toBe("Po");
    expect(namedLines("en", "Po")).toHaveLength(NAMED_IDS.length);
  });

  it("does not say the same praise twice running", () => {
    const said = [0, 1, 2, 3, 4].map((turn) => rotate(PRAISES, turn));
    said.slice(1).forEach((id, index) => expect(id).not.toBe(said[index]));
    expect(new Set(said).size).toBe(PRAISES.length);
  });

  it("keys a stored line by language, voice and exact text", () => {
    expect(namedKey("vi", "Chào Po!")).not.toBe(namedKey("vi", "Chào Bo!"));
    expect(namedKey("vi", "Hello, Po!")).not.toBe(namedKey("en", "Hello, Po!"));
    expect(namedKey("vi", "Chào Po!")).toContain(VOICES.vi.id);
  });
});

// ------------------------------------------------------------- the narrator

const bytes = (label: string): ArrayBuffer => new TextEncoder().encode(label).buffer as ArrayBuffer;
const label = (buffer: ArrayBuffer): string => new TextDecoder().decode(buffer);

interface Rig {
  narrator: Narrator;
  played: string[];
  named: Map<string, ArrayBuffer>;
  /** Resolves the clip being played: true = to the end. */
  finish: (finished?: boolean) => void;
  options: { name: string | null; lang: VoiceLang; missing: Set<string>; broken: Set<string>; auto: boolean; enabled: boolean };
  stops: number;
}

function rig(overrides: Partial<Rig["options"]> = {}): Rig {
  const options = { name: "Po" as string | null, lang: "vi" as VoiceLang, missing: new Set<string>(), broken: new Set<string>(), auto: true, enabled: true, ...overrides };
  const played: string[] = [];
  const named = new Map<string, ArrayBuffer>();
  let pending: ((finished: boolean) => void) | null = null;
  const out = { played, named, options, stops: 0 } as Rig;
  const deps: NarratorDeps = {
    lang: () => options.lang,
    name: () => options.name,
    loadClip: async (lang, id) => (options.missing.has(id) ? null : bytes(`${lang}/${id}`)),
    namedClip: async (lang, text) => named.get(namedKey(lang, text)) ?? null,
    play: (buffer, _key, _gain, onStart) => {
      // Bytes that are not audio cannot be played and are never "heard".
      if (options.broken.has(label(buffer))) return Promise.resolve(null);
      onStart();
      played.push(label(buffer));
      if (options.auto) return Promise.resolve(true);
      return new Promise((resolve) => {
        pending = resolve;
      });
    },
    stop: () => {
      out.stops += 1;
      pending?.(false);
      pending = null;
    },
    ready: async () => {},
    loadEnabled: () => options.enabled,
    saveEnabled: (enabled) => {
      options.enabled = enabled;
    },
  };
  out.narrator = new Narrator(deps);
  out.finish = (finished = true) => {
    pending?.(finished);
    pending = null;
  };
  return out;
}

const tick = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("narrator", () => {
  it("says a lesson's lines in order", async () => {
    const r = rig({ name: null });
    const done = await r.narrator.say([{ reaction: "hello" }, { clip: introId("rook") }, { clip: stepId("rook", 0) }]);
    expect(done).toBe(true);
    expect(r.played).toEqual(["vi/say.hello", "vi/lesson.rook.intro", "vi/lesson.rook.s1"]);
    expect(r.narrator.heard).toEqual(["say.hello", "lesson.rook.intro", "lesson.rook.s1"]);
    expect(r.narrator.getState().speaking).toBeNull();
  });

  it("speaks in the language that is switched on", async () => {
    const r = rig({ name: null, lang: "en" });
    await r.narrator.say([{ clip: stepId("rook", 0) }]);
    expect(r.played).toEqual(["en/lesson.rook.s1"]);
  });

  it("plays the stored recording of a line with the learner's name", async () => {
    const r = rig();
    r.named.set(namedKey("vi", "Giỏi lắm, Po!"), bytes("recorded: Giỏi lắm, Po!"));
    await r.narrator.say([{ reaction: "praise1" }]);
    expect(r.played).toEqual(["recorded: Giỏi lắm, Po!"]);
    expect(r.narrator.heard).toEqual(["named:praise1"]);
  });

  it("keeps to the teacher's voice until the recording with the name is ready: the recorded line without the name", async () => {
    const r = rig();
    await r.narrator.say([{ reaction: "hello" }, { reaction: "praise1" }, { clip: introId("rook") }]);
    expect(r.played).toEqual(["vi/say.hello", "vi/say.praise1", "vi/lesson.rook.intro"]);
    expect(r.narrator.heard).toEqual(["say.hello", "say.praise1", "lesson.rook.intro"]);
  });

  it("never uses the computer's own voice, in either language", async () => {
    const spoken: unknown[] = [];
    const real = (globalThis as { speechSynthesis?: unknown }).speechSynthesis;
    (globalThis as { speechSynthesis?: unknown }).speechSynthesis = { speak: (u: unknown) => spoken.push(u), getVoices: () => [{ name: "Linh", lang: "vi-VN" }, { name: "Ava", lang: "en-US" }], cancel: () => {} };
    try {
      for (const lang of ["vi", "en"] as const) {
        const r = rig({ lang });
        await r.narrator.say([{ reaction: "hello" }, { reaction: "praise1" }, { reaction: "praise2" }, { reaction: "praise3" }, { reaction: "praise4" }, { reaction: "done" }, { reaction: "bye" }]);
        expect(r.played).toEqual(["hello", "praise1", "praise2", "praise3", "praise4", "done", "bye"].map((id) => `${lang}/say.${id}`));
      }
      expect(spoken).toEqual([]);
    } finally {
      (globalThis as { speechSynthesis?: unknown }).speechSynthesis = real;
    }
  });

  it("never tries to say the placeholder name, and lines without a name stay recorded", async () => {
    const r = rig({ name: PLACEHOLDER_NAME });
    await r.narrator.say([{ reaction: "hello" }]);
    const named = rig();
    await named.narrator.say([{ reaction: "stars3" }]);
    expect(r.played).toEqual(["vi/say.hello"]);
    expect(named.played).toEqual(["vi/say.stars3"]);
  });

  it("is cut off by the next thing to say", async () => {
    const r = rig({ name: null, auto: false });
    const first = r.narrator.say([{ clip: introId("rook") }, { clip: stepId("rook", 0) }]);
    await tick();
    expect(r.narrator.getState().speaking).toBe("lesson.rook.intro");
    const second = r.narrator.say([{ reaction: "praise1" }]);
    expect(await first).toBe(false);
    await tick();
    r.finish();
    expect(await second).toBe(true);
    // The first turn's second line was never started.
    expect(r.played).toEqual(["vi/lesson.rook.intro", "vi/say.praise1"]);
  });

  it("stops at once and stays quiet when switched off", async () => {
    const r = rig({ name: null, auto: false });
    const talking = r.narrator.say([{ clip: introId("rook") }]);
    await tick();
    r.narrator.setEnabled(false);
    expect(await talking).toBe(false);
    expect(r.narrator.getState()).toEqual({ enabled: false, speaking: null });
    expect(r.options.enabled).toBe(false);
    expect(await r.narrator.say([{ clip: introId("rook") }])).toBe(false);
    expect(r.played).toEqual(["vi/lesson.rook.intro"]);
  });

  it("skips a clip that cannot be loaded and carries on", async () => {
    const r = rig({ name: null, missing: new Set([introId("rook")]) });
    expect(await r.narrator.say([{ clip: introId("rook") }, { clip: stepId("rook", 0) }])).toBe(true);
    expect(r.played).toEqual(["vi/lesson.rook.s1"]);
  });

  it("does not count a clip that turns out not to be audio as said", async () => {
    const r = rig({ name: null, broken: new Set(["vi/lesson.rook.intro"]) });
    expect(await r.narrator.say([{ clip: introId("rook") }, { clip: stepId("rook", 0) }])).toBe(true);
    expect(r.narrator.heard).toEqual(["lesson.rook.s1"]);
  });

  it("falls back when a stored recording with the name will not play", async () => {
    const r = rig({ broken: new Set(["damaged"]) });
    r.named.set(namedKey("vi", "Chào Po!"), bytes("damaged"));
    await r.narrator.say([{ reaction: "hello" }]);
    expect(r.played).toEqual(["vi/say.hello"]);
    expect(r.narrator.heard).toEqual(["say.hello"]);
  });
});

// --------------------------------------------------------------- name voice

function memoryStore(): ClipStore & { data: Map<string, ArrayBuffer> } {
  const data = new Map<string, ArrayBuffer>();
  return { data, get: async (key) => data.get(key) ?? null, set: async (key, value) => void data.set(key, value) };
}

describe("name voice", () => {
  it("speaks each line with the learner's name once and keeps it", async () => {
    const store = memoryStore();
    const asked: string[] = [];
    const voice = new NameVoice(store, {
      vi: async (text) => {
        asked.push(text);
        return bytes(text);
      },
    });
    expect(await voice.clip("vi", "Chào Po!")).toBeNull();
    expect(await voice.warm("vi", "Po")).toBe(NAMED_IDS.length);
    expect(asked).toContain("Chào Po!");
    expect(asked).toContain("Tạm biệt, hẹn gặp Po ở bài tập tiếp theo!");
    expect(asked).toHaveLength(NAMED_IDS.length);
    expect(label((await voice.clip("vi", "Chào Po!"))!)).toBe("Chào Po!");
    // A second pass, and a fresh start over the same storage, ask for nothing.
    await voice.warm("vi", "Po");
    const restarted = new NameVoice(store, { vi: async () => null });
    expect(label((await restarted.clip("vi", "Giỏi lắm, Po!"))!)).toBe("Giỏi lắm, Po!");
    expect(asked).toHaveLength(NAMED_IDS.length);
  });

  it("asks only once for a line already on its way", async () => {
    let calls = 0;
    const voice = new NameVoice(memoryStore(), {
      vi: async (text) => {
        calls += 1;
        await tick();
        return bytes(text);
      },
    });
    await Promise.all([voice.ensure("vi", "Chào Po!"), voice.ensure("vi", "Chào Po!")]);
    expect(calls).toBe(1);
  });

  it("stores nothing when the name cannot be spoken here", async () => {
    const store = memoryStore();
    const offline = new NameVoice(store, { vi: async () => null });
    expect(await offline.warm("vi", "Po")).toBe(0);
    expect(await new NameVoice(store).warm("en", "Po")).toBe(0);
    expect(await offline.warm("vi", PLACEHOLDER_NAME)).toBe(0);
    expect(store.data.size).toBe(0);
  });
});
