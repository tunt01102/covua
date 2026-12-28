// The named-line voice bridge (src/voice.js) against a stand-in voice service:
//   node test/voice-service.mjs
// Checks what is asked of the service, and that a line is only accepted when
// the service's own listening-back passed it.
import { createServer } from "node:http";

let failed = 0;
const check = (name, ok, detail = "") => { if (!ok) failed += 1; console.log(`[${ok ? "PASS" : "FAIL"}] ${name}${detail ? " :: " + detail : ""}`); };

const asked = [];
/** text -> how the stand-in service answers it. */
const script = new Map();
const server = createServer((request, response) => {
  if (request.method === "POST" && request.url.startsWith("/api/jobs")) {
    let body = "";
    request.on("data", (chunk) => { body += chunk; });
    request.on("end", () => {
      const job = JSON.parse(body);
      asked.push(job);
      const answer = script.get(job.params.text) ?? { status: "done", passed: [true] };
      response.setHeader("content-type", "application/json");
      response.end(JSON.stringify({
        id: "job1",
        status: answer.status,
        result: { sentences: answer.passed.map((passed) => ({ passed })) },
        files: { mp3: { url: answer.url ?? "/files/outputs/tts/job1/voice.mp3" } },
      }));
    });
    return;
  }
  if (request.url === "/files/outputs/tts/job1/voice.mp3") {
    response.setHeader("content-type", "audio/mpeg");
    response.end(Buffer.from("ID3-fake-mp3-bytes"));
    return;
  }
  response.statusCode = 404;
  response.end();
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
process.env.COVUA_VOICE_URL = `http://127.0.0.1:${server.address().port}`;
const { synthNamedLine } = await import("../src/voice.js");

const good = await synthNamedLine({ text: "  Giỏi lắm,   Po! ", lang: "vi" });
check("a line the service heard back correctly comes home as audio bytes", good instanceof Uint8Array && Buffer.from(good).toString() === "ID3-fake-mp3-bytes");
check("the line is asked for in the school's voice, tidied, in Vietnamese", asked.length === 1 && asked[0].type === "tts" && asked[0].params.text === "Giỏi lắm, Po!" && asked[0].params.voice === "stock-nu-bac-tin-tuc" && asked[0].params.lang === "vi" && asked[0].params.one_voice === true, JSON.stringify(asked[0]));

script.set("Chào Po!", { status: "done", passed: [false] });
check("a line the service did not recognise when it listened back is refused", (await synthNamedLine({ text: "Chào Po!", lang: "vi" })) === null);
script.set("Chào Na! Giỏi lắm!", { status: "done", passed: [true, false] });
check("one bad sentence refuses the whole line", (await synthNamedLine({ text: "Chào Na! Giỏi lắm!", lang: "vi" })) === null);
script.set("Chào Bo!", { status: "error", passed: [true] });
check("a failed job is refused", (await synthNamedLine({ text: "Chào Bo!", lang: "vi" })) === null);
script.set("Chào Mi!", { status: "done", passed: [true], url: "http://elsewhere.example/voice.mp3" });
check("audio is only ever fetched from the service itself", (await synthNamedLine({ text: "Chào Mi!", lang: "vi" })) === null);

const before = asked.length;
check("English is not sent to the Vietnamese voice", (await synthNamedLine({ text: "Hello, Po!", lang: "en" })) === null);
check("an empty or oversized line is not sent", (await synthNamedLine({ text: "   ", lang: "vi" })) === null && (await synthNamedLine({ text: "a".repeat(201), lang: "vi" })) === null && (await synthNamedLine(null)) === null);
check("refused requests never reach the service", asked.length === before);

// Lines are spoken one at a time, in the order asked.
script.clear();
const order = await Promise.all(["Một, Po!", "Hai, Po!", "Ba, Po!"].map((text) => synthNamedLine({ text, lang: "vi" })));
check("several lines are spoken in order", order.every((bytes) => bytes instanceof Uint8Array) && asked.slice(-3).map((job) => job.params.text).join("|") === "Một, Po!|Hai, Po!|Ba, Po!");

server.close();
// With no service at all the bridge answers null rather than throwing.
check("no service: the line is simply not available", (await synthNamedLine({ text: "Chào Po!", lang: "vi" })) === null);

console.log(failed === 0 ? "ALL PASS" : `${failed} FAILED`);
process.exit(failed === 0 ? 0 : 1);
