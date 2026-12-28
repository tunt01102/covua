// Speaks a short line in the chess school's Vietnamese voice, for lines that
// carry the learner's name ("Giỏi lắm, Po!") and so cannot be recorded ahead.
//
// The voice lives in a MediaForge service on the same computer. Where there is
// none (any Mac but the author's, most likely) every call answers null and the
// game says the recorded line without the name, so nothing here is required to play.

const SERVICE = process.env.COVUA_VOICE_URL ?? "http://127.0.0.1:8765";
const VOICE = "stock-nu-bac-tin-tuc";
const MAX_CHARS = 200;

let queue = Promise.resolve();
/** After a refused connection, stop asking for a while instead of failing on every line. */
let quietUntil = 0;

async function synthOne(text) {
  if (Date.now() < quietUntil) return null;
  try {
    const response = await fetch(`${SERVICE}/api/jobs?wait=true&timeout=240`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ type: "tts", params: { text, voice: VOICE, lang: "vi", one_voice: true } }),
      signal: AbortSignal.timeout(260_000),
    });
    if (!response.ok) return null;
    const job = await response.json();
    if (job?.status !== "done") return null;
    // The service listens back to what it said. A line it did not recognise
    // may have the name wrong ("Chào Po!" has come back as "Chào bà!"), and a
    // stored line is kept for good - so only a line that passed is accepted.
    const sentences = job?.result?.sentences;
    if (!Array.isArray(sentences) || sentences.length === 0 || sentences.some((sentence) => sentence?.passed !== true)) return null;
    const url = job?.files?.mp3?.url;
    if (typeof url !== "string" || !url.startsWith("/files/")) return null;
    const audio = await fetch(`${SERVICE}${url}`, { signal: AbortSignal.timeout(30_000) });
    if (!audio.ok) return null;
    return new Uint8Array(await audio.arrayBuffer());
  } catch {
    quietUntil = Date.now() + 60_000;
    return null;
  }
}

/**
 * -> MP3 bytes, or null when the line cannot be spoken here. One line at a
 * time: the service works through them in order anyway.
 */
export function synthNamedLine(payload) {
  const lang = payload?.lang;
  const text = typeof payload?.text === "string" ? payload.text.replace(/\s+/g, " ").trim() : "";
  if (lang !== "vi" || !text || text.length > MAX_CHARS) return Promise.resolve(null);
  const result = queue.then(() => synthOne(text));
  queue = result.catch(() => null);
  return result;
}
