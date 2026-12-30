/**
 * END-TO-END GATE FOR XIANGQI AND GO OVER THE NETWORK
 *
 * Starts the real relay with each game's rules and plays whole games with two
 * real WebSocket clients: refusals, reconnecting, the count in Go, rematches.
 *
 * Run: node server/e2e-games.mjs      Exits non-zero when a check fails.
 */
import { setTimeout as delay } from "node:timers/promises";
import WebSocket from "ws";

import { rulesFor } from "./boardRoom.js";
import { PROTOCOL_VERSION as v } from "./protocolConstants.js";
import { startRelay } from "./relay.js";
import { Go, emptyBoard } from "./rules/go.js";
import { START_FEN, Xiangqi } from "./rules/xiangqi.js";

let failures = 0;
function check(name, pass, detail = "") {
  if (!pass) failures += 1;
  console.log(`[${pass ? "PASS" : "FAIL"}] ${name}${!pass || detail ? ` :: ${typeof detail === "string" ? detail : JSON.stringify(detail)}` : ""}`);
}

async function client(port) {
  const socket = new WebSocket(`ws://127.0.0.1:${port}`);
  const inbox = [];
  socket.on("message", (raw) => inbox.push(JSON.parse(raw.toString("utf8"))));
  await new Promise((resolve, reject) => socket.once("open", resolve).once("error", reject));
  return {
    inbox,
    send: (message) => socket.send(JSON.stringify(message)),
    move: (action) => socket.send(JSON.stringify({ t: "move", from: action, to: action, promotion: null })),
    close: () => socket.close(),
    /** The next message of this kind, taking it out of the inbox. */
    async next(type, ms = 2000) {
      for (let waited = 0; waited < ms; waited += 10) {
        const at = inbox.findIndex((message) => message.t === type);
        if (at >= 0) return inbox.splice(at, 1)[0];
        await delay(10);
      }
      throw new Error(`no "${type}" within ${ms} ms; got ${inbox.map((message) => message.t).join(", ")}`);
    },
  };
}

/** Opens a hall and seats two players. */
async function hall(port, { seat, setup, clockMinutes = null }) {
  const host = await client(port);
  host.send({ t: "create", v, name: "An", seat, clockMinutes, setup });
  const seated = await host.next("seated");
  const guest = await client(port);
  guest.send({ t: "join", v, name: "Bình", code: seated.code });
  const joined = await guest.next("seated");
  // Seating a guest sends the state to everyone once more; start from a clean slate.
  await delay(50);
  host.inbox.length = 0;
  guest.inbox.length = 0;
  return { host, guest, seated, joined };
}

const both = async (players, type) => Promise.all(players.map((player) => player.next(type)));

async function xiangqi() {
  const relay = await startRelay({ port: 0, host: "127.0.0.1", log: () => {}, rules: rulesFor("xiangqi") });
  const { host, guest, seated, joined } = await hall(relay.port, { seat: "w" });
  check("xiangqi: a hall opens on the starting position", seated.state.start === START_FEN && joined.state.fen === START_FEN && joined.color === "b");

  guest.move("h10g8");
  check("xiangqi: Black cannot open the game", (await guest.next("error")).code === "not-your-turn");
  host.move("h1h2");
  check("xiangqi: an impossible move is refused and the board sent again", (await host.next("error")).code === "illegal-move" && (await host.next("state")).state.fen === START_FEN);
  host.move("e2e4");
  check("xiangqi: a move from an empty point is refused", (await host.next("error")).code === "illegal-move");
  host.send({ t: "move", from: "; drop", to: null, promotion: null });
  check("xiangqi: nonsense is refused as nonsense", (await host.next("error")).code === "bad-message");

  const copy = new Xiangqi();
  const line = ["h3e3", "h10g8", "h1g3", "b10c8", "a1a2", "a10a9", "e3e7", "g8e7"];
  let agreed = true;
  for (const [index, action] of line.entries()) {
    (index % 2 === 0 ? host : guest).move(action);
    if (!copy.play(action)) throw new Error(`the script itself is wrong at ${action}`);
    const [one, two] = await both([host, guest], "moved");
    agreed &&= one.move.fen === copy.fen() && two.move.fen === copy.fen() && one.move.ply === index && one.move.from === action;
  }
  check("xiangqi: both players see every move, with the same board after it", agreed);

  // Dropping out and coming back gives the whole game, not just the position.
  guest.close();
  await host.next("peer");
  const back = await client(relay.port);
  back.send({ t: "resume", v, code: joined.code, token: joined.token });
  const again = await back.next("seated");
  check("xiangqi: a returning player is given the whole record", again.color === "b" && again.state.moves.map((move) => move.from).join() === line.join(), `${again.state.moves.length} moves`);

  back.send({ t: "resign" });
  const [over] = await both([host, back], "over");
  check("xiangqi: resigning ends the game", over.result.winner === "w" && over.result.reason === "resignation");
  host.send({ t: "rematch" });
  back.send({ t: "rematch" });
  const [swapped] = await both([host, back], "seated");
  check("xiangqi: a rematch swaps sides and clears the board", swapped.color === "b" && swapped.state.fen === START_FEN && swapped.state.moves.length === 0);
  await relay.close();
}

async function xiangqiMate() {
  const relay = await startRelay({ port: 0, host: "127.0.0.1", log: () => {}, rules: rulesFor("xiangqi") });
  const { host, guest } = await hall(relay.port, { seat: "w" });
  // Two cannons on the centre file while Black shuffles a chariot.
  const line = ["h3e3", "a10a9", "b3b5", "a9a10", "e3e7", "a10a9", "b5e5"];
  for (const [index, action] of line.entries()) {
    (index % 2 === 0 ? host : guest).move(action);
    await both([host, guest], "moved");
  }
  const [over, theirs] = await both([host, guest], "over");
  check("xiangqi: checkmate is declared to both by the hall", over.result.winner === "w" && over.result.reason === "checkmate" && theirs.result.reason === "checkmate", over.result);
  host.move("h1g3");
  check("xiangqi: nothing can be played after the end", (await host.next("error")).code === "game-over");
  await relay.close();
}

async function go() {
  const relay = await startRelay({ port: 0, host: "127.0.0.1", log: () => {}, rules: rulesFor("go") });
  const { host, guest, seated } = await hall(relay.port, { seat: "b", setup: "13", clockMinutes: 5 });
  check("go: the hall uses the board size the host chose", seated.state.start === emptyBoard(13) && seated.color === "b" && seated.state.turn === "b");
  guest.move("D4");
  check("go: White cannot open the game", (await guest.next("error")).code === "not-your-turn");
  host.move("accept");
  check("go: nothing to accept while stones are being placed", (await host.next("error")).code === "illegal-move");

  const copy = new Go(emptyBoard(13));
  const line = ["A2", "A1", "B1", "K10", "D4", "pass", "pass"];
  let agreed = true;
  for (const [index, action] of line.entries()) {
    (index % 2 === 0 ? host : guest).move(action);
    if (!copy.play(action)) throw new Error(`the script itself is wrong at ${action}`);
    const [one, two] = await both([host, guest], "moved");
    agreed &&= one.move.fen === copy.fen() && two.move.fen === copy.fen();
  }
  check("go: both players see every stone, captures included", agreed && copy.prisoners.b === 1);

  // The count: either side may speak, and the clock stands still.
  const room = relay.rooms.get(seated.code);
  const before = room.toState().clock;
  await delay(400);
  const after = room.toState().clock;
  check("go: nobody's clock runs during the count", before.blackMs === after.blackMs && before.whiteMs === after.whiteMs, `${before.blackMs}/${before.whiteMs}`);
  guest.move("accept");
  await both([host, guest], "moved");
  guest.move("accept");
  check("go: accepting twice is refused", (await guest.next("error")).code === "illegal-move");
  host.move("mark K10");
  const [marked] = await both([host, guest], "moved");
  check("go: a stone can be marked dead by either side", marked.move.from === "mark K10" && marked.move.color === "b");
  check("go: a new mark withdraws the agreement", room.game.accepted.w === false);
  host.move("accept");
  await both([host, guest], "moved");
  check("go: one side accepting is not enough", room.over === false);
  guest.move("accept");
  const [over] = await both([host, guest], "over");
  check("go: the count both accept decides the game", over.result.winner === "b" && over.result.reason === "score" && over.result.score.b === 169 && over.result.score.w === 7.5, over.result);
  const replay = new Go(over.state.start);
  const replayed = over.state.moves.every((move) => replay.play(move.from, move.color));
  check("go: the record replays to the same result", replayed && replay.outcome()?.winner === "b");

  guest.send({ t: "rematch" });
  host.send({ t: "rematch" });
  const [swapped] = await both([host, guest], "seated");
  check("go: a rematch keeps the board size and swaps sides", swapped.color === "w" && swapped.state.start === emptyBoard(13) && swapped.state.clock.blackMs > 299_000);

  const odd = await client(relay.port);
  odd.send({ t: "create", v, name: "Chi", seat: "b", clockMinutes: null, setup: "9999" });
  check("go: an impossible board size falls back to 9x9", (await odd.next("seated")).state.start === emptyBoard(9));

  // A long game must still fit in one message for a player who comes back.
  let seed = 7;
  for (let i = 0; i < 400 && room.game.phase() === "play"; i += 1) {
    const legal = room.game.legal().filter((action) => action !== "pass");
    seed = (seed * 48271) % 2147483647;
    if (!legal.length || !room.applyMove(room.game.turn(), legal[seed % legal.length]).ok) break;
  }
  const size = JSON.stringify({ t: "state", state: room.toState() }).length;
  check("go: a long record stays well under the message limit", room.moves.length > 150 && size < 200_000, `${room.moves.length} moves, ${size} bytes`);
  await relay.close();
}

try {
  await xiangqi();
  await xiangqiMate();
  await go();
} catch (error) {
  check("the run finished", false, String(error?.stack ?? error));
}
console.log(failures ? `\n${failures} check(s) failed` : "\nAll checks passed");
process.exit(failures ? 1 : 0);
