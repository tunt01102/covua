/**
 * What the school's teacher says out loud.
 *
 * Two kinds of line:
 *
 *  - FIXED lines never change, so they are recorded ahead of time and shipped
 *    as clips in `public/voice/<lang>/<id>.mp3` (tools/voice/). Every lesson
 *    opener, every step and a plain version of every reaction is one of these.
 *  - NAMED lines carry the learner's name ("Giỏi lắm, Po!"). A name is typed in
 *    by the player, so these cannot be recorded ahead of time; they are spoken
 *    at run time (audio/nameVoice.ts) and fall back to the plain fixed line.
 *
 * Pure data and pure functions: the test suite checks every line against the
 * recorded clips, so a sentence cannot be reworded without re-recording it.
 */

import { LESSONS, type Lesson } from "@game/lessons";
import * as OWN from "@game/messages";
import { HINT_LINE, SCHOOL_NAME_EN } from "@game/messages";
import type { Words } from "./progress";

export type VoiceLang = "vi" | "en";
export const VOICE_LANGS: readonly VoiceLang[] = ["vi", "en"];

/** The voices the clips are recorded in. Changing one invalidates every cached named line. */
export const VOICES: Record<VoiceLang, { id: string; label: string }> = {
  vi: { id: "stock-nu-bac-tin-tuc", label: "Nữ · Bắc · Tin tức" },
  en: { id: "af_heart", label: "Kokoro · Heart" },
};

/** The name a profile has before anyone types a real one: never spoken. */
export const PLACEHOLDER_NAME = "Kỳ thủ";

export type ReactionId =
  | "hello"
  | "hall"
  | "praise1"
  | "praise2"
  | "praise3"
  | "praise4"
  | "retry1"
  | "retry2"
  | "hint"
  | "done"
  | "stars3"
  | "starsLess"
  | "bye"
  | "byeLast";

interface Reaction {
  /** Said when there is no usable name, and as the fallback for `named`. */
  plain: Words;
  /** Said with the learner's name in place of `{name}`. */
  named?: Words;
}

export const REACTIONS: Record<ReactionId, Reaction> = {
  hello: {
    plain: { vi: "Chào bạn!", en: "Hello!" },
    named: { vi: "Chào {name}!", en: "Hello, {name}!" },
  },
  hall: {
    plain: { vi: "Chào mừng bạn đến với Trường cờ! Hãy chọn một bài học nhé.", en: `Welcome to the ${SCHOOL_NAME_EN}! Pick a lesson to begin.` },
    named: { vi: "Chào mừng {name} đến với Trường cờ! Hãy chọn một bài học nhé.", en: `Welcome to the ${SCHOOL_NAME_EN}, {name}! Pick a lesson to begin.` },
  },
  praise1: {
    plain: { vi: "Giỏi lắm!", en: "Well done!" },
    named: { vi: "Giỏi lắm, {name}!", en: "Well done, {name}!" },
  },
  praise2: {
    plain: { vi: "Làm rất tốt!", en: "Great job!" },
    named: { vi: "Làm rất tốt, {name}!", en: "Great job, {name}!" },
  },
  praise3: {
    plain: { vi: "Chính xác! Bạn giỏi quá!", en: "Exactly right! You are good at this!" },
    named: { vi: "Chính xác! {name} giỏi quá!", en: "Exactly right! You are good at this, {name}!" },
  },
  praise4: {
    plain: { vi: "Tuyệt vời!", en: "Wonderful!" },
    named: { vi: "Tuyệt vời, {name}!", en: "Wonderful, {name}!" },
  },
  retry1: {
    plain: { vi: "Chưa đúng rồi. Mình xếp lại quân rồi thử lại nhé!", en: "Not quite. Let's put the pieces back and try again!" },
    named: { vi: "Chưa đúng rồi, {name} ơi. Mình xếp lại quân rồi thử lại nhé!", en: "Not quite, {name}. Let's put the pieces back and try again!" },
  },
  retry2: {
    plain: { vi: "Gần đúng rồi. Thử thêm lần nữa nào!", en: "So close. Have another go!" },
    named: { vi: "Gần đúng rồi, {name}. Thử thêm lần nữa nào!", en: "So close, {name}. Have another go!" },
  },
  hint: {
    plain: HINT_LINE,
    named: { vi: `{name} ${HINT_LINE.vi[0].toLowerCase()}${HINT_LINE.vi.slice(1)}`, en: `{name}, ${HINT_LINE.en[0].toLowerCase()}${HINT_LINE.en.slice(1)}` },
  },
  done: {
    plain: { vi: "Chúc mừng bạn đã hoàn thành bài học!", en: "Congratulations, you finished the lesson!" },
    named: { vi: "Chúc mừng {name} đã hoàn thành bài học!", en: "Congratulations, {name}, you finished the lesson!" },
  },
  stars3: {
    plain: { vi: "Không sai nước nào và không cần gợi ý. Ba sao vàng!", en: "No mistakes and no hints. Three gold stars!" },
  },
  starsLess: {
    plain: {
      vi: "Lần sau, hãy thử không sai và không dùng gợi ý để đạt đủ ba sao nhé.",
      en: "Next time, try it with no mistakes and no hints to earn all three stars.",
    },
  },
  bye: {
    plain: { vi: "Tạm biệt, hẹn gặp bạn ở bài tập tiếp theo!", en: "Goodbye, see you in the next lesson!" },
    named: { vi: "Tạm biệt, hẹn gặp {name} ở bài tập tiếp theo!", en: "Goodbye, {name}, see you in the next lesson!" },
  },
  byeLast: {
    plain: { vi: "Bạn đã học xong cả Trường cờ. Tạm biệt, hẹn gặp bạn trên bàn cờ!", en: `You have finished the whole ${SCHOOL_NAME_EN}. Goodbye, see you at the board!` },
    named: {
      vi: "{name} đã học xong cả Trường cờ. Tạm biệt, hẹn gặp {name} trên bàn cờ!",
      en: `You have finished the whole ${SCHOOL_NAME_EN}, {name}. Goodbye, see you at the board!`,
    },
  },
};

// A game whose teacher does not speak of boards and pieces words some lines its own way (`REACTION_WORDS`).
Object.assign(REACTIONS, (OWN as { REACTION_WORDS?: Partial<Record<ReactionId, Reaction>> }).REACTION_WORDS ?? {});

export const REACTION_IDS = Object.keys(REACTIONS) as ReactionId[];
export const PRAISES: readonly ReactionId[] = ["praise1", "praise2", "praise3", "praise4"];
export const RETRIES: readonly ReactionId[] = ["retry1", "retry2"];
/** Reactions that have a version with the learner's name in it. */
export const NAMED_IDS: readonly ReactionId[] = REACTION_IDS.filter((id) => REACTIONS[id].named);

export interface FixedLine {
  /** Clip id: also the file name, so only [a-z0-9.-]. */
  id: string;
  text: Words;
}

export const introId = (lessonId: string): string => `lesson.${lessonId}.intro`;
export const stepId = (lessonId: string, index: number): string => `lesson.${lessonId}.s${index + 1}`;
export const reactionId = (id: ReactionId): string => `say.${id}`;

function lessonLines(lesson: Lesson): FixedLine[] {
  return [{ id: introId(lesson.id), text: lesson.intro }, ...lesson.steps.map((step, index) => ({ id: stepId(lesson.id, index), text: step.say }))];
}

/** Every line that ships as a recorded clip, in both languages. */
export const FIXED_LINES: readonly FixedLine[] = [
  ...LESSONS.flatMap(lessonLines),
  ...REACTION_IDS.map((id) => ({ id: reactionId(id), text: REACTIONS[id].plain })),
];

/**
 * A name fit to be spoken, or null when the plain line should be used: the
 * untouched placeholder, or nothing a voice could pronounce.
 */
export function speakableName(name: string | null | undefined): string | null {
  const clean = (name ?? "").replace(/\s+/g, " ").trim();
  if (!clean || clean === PLACEHOLDER_NAME) return null;
  // Needs at least one letter; a name made of digits or symbols is not read out.
  if (!/\p{L}/u.test(clean)) return null;
  return clean;
}

/** The text of a reaction for this learner: with the name when there is one to say. */
export function reactionText(id: ReactionId, lang: VoiceLang, name: string | null | undefined): string {
  const reaction = REACTIONS[id];
  const spoken = speakableName(name);
  if (!spoken || !reaction.named) return reaction.plain[lang];
  return reaction.named[lang].split("{name}").join(spoken);
}

/** Every named line for one learner in one language, as [reaction, text]. */
export function namedLines(lang: VoiceLang, name: string | null | undefined): [ReactionId, string][] {
  if (!speakableName(name)) return [];
  return NAMED_IDS.map((id) => [id, reactionText(id, lang, name)]);
}

/** FNV-1a, 32 bit, as 8 hex digits: ties a recorded clip to the exact text it says. */
export function textHash(text: string): string {
  let hash = 0x811c9dc5;
  for (const unit of new TextEncoder().encode(text)) {
    hash ^= unit;
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

/** Cache key of a named line: voice + language + exact text. */
export function namedKey(lang: VoiceLang, text: string): string {
  return `${lang}:${VOICES[lang].id}:${textHash(text)}`;
}

/** Picks one of `options`, moving on by one each call so praise does not repeat itself. */
export function rotate<T>(options: readonly T[], turn: number): T {
  return options[((turn % options.length) + options.length) % options.length];
}

export interface ClipInfo {
  /** textHash() of the sentence the clip says. */
  hash: string;
  seconds: number;
}

export interface VoiceManifest {
  voices: Record<VoiceLang, string>;
  clips: Record<VoiceLang, Record<string, ClipInfo>>;
}
