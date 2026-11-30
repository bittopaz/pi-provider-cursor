import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("node:fs/promises", async (importOriginal) => {
	const actual = await importOriginal<typeof import("node:fs/promises")>();
	return {
		...actual,
		appendFile: async (
			path: Parameters<typeof actual.appendFile>[0],
			data: Parameters<typeof actual.appendFile>[1],
			options?: Parameters<typeof actual.appendFile>[2],
		) => {
			if (String(data).includes('"phase":"end"')) await new Promise((resolve) => setTimeout(resolve, 50));
			return actual.appendFile(path, data, options);
		},
	};
});

import { cursorTurnTraceEnabled, cursorTurnTraceFile, traceCursorTurn } from "../src/cursor-turn-trace.js";

type Env = Record<string, string | undefined>;

let dir: string | undefined;

async function logFile(): Promise<string> {
	dir ??= await mkdtemp(join(tmpdir(), "cursor-turn-trace-"));
	return join(dir, "trace.jsonl");
}

async function lines(file: string): Promise<Array<Record<string, unknown>>> {
	const text = await readFile(file, "utf8");
	return text.trim().split("\n").map((line) => JSON.parse(line) as Record<string, unknown>);
}

afterEach(async () => {
	if (!dir) return;
	await rm(dir, { recursive: true, force: true });
	dir = undefined;
});

describe("cursorTurnTraceEnabled", () => {
	it("is off without the flag and rejects explicit falsy values", () => {
		const off: Env[] = [
			{},
			{ PI_CURSOR_TURN_TRACE: "" },
			{ PI_CURSOR_TURN_TRACE: "0" },
			{ PI_CURSOR_TURN_TRACE: "false" },
			{ PI_CURSOR_TURN_TRACE: " off " },
		];
		for (const env of off) expect(cursorTurnTraceEnabled(env)).toBe(false);
	});

	it("treats any other value as on", () => {
		expect(cursorTurnTraceEnabled({ PI_CURSOR_TURN_TRACE: "1" })).toBe(true);
	});
});

describe("cursorTurnTraceFile", () => {
	it("defaults to the temp directory", () => {
		const temp = process.platform === "win32" ? tmpdir() : "/tmp";
		expect(cursorTurnTraceFile({})).toBe(join(temp, "pi-cursor-turn-trace.jsonl"));
	});

	it("uses a set file path", () => {
		expect(cursorTurnTraceFile({ PI_CURSOR_TURN_TRACE_FILE: " /custom/trace.jsonl " })).toBe("/custom/trace.jsonl");
	});
});

describe("traceCursorTurn", () => {
	it("writes nothing while the trace is off", async () => {
		const file = await logFile();
		const env: Env = { PI_CURSOR_TURN_TRACE: "0", PI_CURSOR_TURN_TRACE_FILE: file };
		await traceCursorTurn("open", {}, 0, env);
		await expect(readFile(file)).rejects.toThrow();
	});

	it("records the silent gap before the first delta and the short burst that follows", async () => {
		const file = await logFile();
		const env: Env = { PI_CURSOR_TURN_TRACE: "1", PI_CURSOR_TURN_TRACE_FILE: file };
		const opened = 1_700_000_000_000;
		await traceCursorTurn("open", { model: "grok-4.7" }, opened, env);
		await traceCursorTurn("send-start", {}, opened + 20, env);
		await traceCursorTurn("send-end", {}, opened + 40, env);
		await traceCursorTurn("delta", { type: "thinking-delta" }, opened + 316_000, env);
		await traceCursorTurn("delta", { type: "thinking-delta" }, opened + 316_400, env);
		await traceCursorTurn("close", { reason: "toolUse" }, opened + 316_800, env);
		const written = await lines(file);
		expect(written.map((line) => line.event)).toEqual(["open", "send-start", "send-end", "delta", "delta", "close"]);
		expect(written[3]).toMatchObject({ event: "delta", type: "thinking-delta", phase: "start", elapsedMs: 316_000, sinceMs: 315_960 });
		expect(written[4]).toMatchObject({ event: "delta", type: "thinking-delta", phase: "end", count: 2, spanMs: 400 });
		expect(written[5]).toMatchObject({ event: "close", reason: "toolUse", elapsedMs: 316_800 });
		expect(written.every((line) => !("text" in line))).toBe(true);
	});
});
