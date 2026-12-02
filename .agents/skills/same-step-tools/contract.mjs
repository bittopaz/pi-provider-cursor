import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const source = readFileSync(resolve(root, "src/cursor-session.ts"), "utf8");

function bodyOf(signature) {
  const start = source.indexOf(signature);
  if (start < 0) throw new Error(`missing ${signature}`);
  const brace = source.indexOf("{", start);
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    const char = source[i];
    if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(brace, i + 1);
    }
  }
  throw new Error(`unclosed ${signature}`);
}

const missing = [];

function has(name, ok) {
  if (!ok) missing.push(name);
}

const schedule = bodyOf("function scheduleFlush(): void");
const openGuard = schedule.indexOf("if (stepOpen)");
const microtask = schedule.indexOf("queueMicrotask");
has("hold", openGuard >= 0 && microtask >= 0 && openGuard < microtask);

const timeoutAt = schedule.indexOf("setTimeout");
const callback = timeoutAt < 0 ? "" : schedule.slice(timeoutAt);
const waitAt = callback.indexOf("if (stepOpen) return");
const clearAt = callback.indexOf("expectedToolCount = undefined");
has("timer", waitAt >= 0 && clearAt >= 0 && waitAt < clearAt);

const update = bodyOf("function applyUpdate");
const started = update.indexOf('update.type === "step-started"');
const completed = update.indexOf('update.type === "step-completed"');
has("start", started >= 0 && update.slice(started, started + 180).includes("stepOpen = true") && update.slice(started, started + 180).includes("clearFlushTimer()"));
has("complete", completed >= 0 && update.slice(completed, completed + 280).includes("stepOpen = false") && update.slice(completed, completed + 280).includes("flushParks()"));

if (missing.length === 0) {
  process.stdout.write("contract ok\n");
  process.exit(0);
}

process.stderr.write(`contract drift: ${missing.join(", ")}\n`);
if (missing.includes("hold") || missing.includes("timer")) {
  process.stderr.write(
    "scheduleFlush delivers while stepOpen is true. A tool call that arrives later in the same Cursor step is rejected, and the write it was supposed to do never runs.\n",
  );
}
if (missing.includes("start") || missing.includes("complete")) {
  process.stderr.write(
    "applyUpdate no longer treats step-started and step-completed as the open and close of the model step.\n",
  );
}
process.exit(2);
