import { readFileSync, rmSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CURSOR_TOOL_RESULT_JSON_LIMIT_BYTES, cursorToolResultText } from "../src/cursor-tool-result.js";

function jsonBytes(text: string): number {
	return Buffer.byteLength(JSON.stringify(text), "utf8");
}

describe("cursorToolResultText", () => {
	it("returns short output unchanged", () => {
		const text = "versions head\n";
		expect(cursorToolResultText(text, () => {
			throw new Error("should not save");
		})).toBe(text);
	});

	it("writes a host file and stays under the spill limit", () => {
		const text = `{"versions":${JSON.stringify("x".repeat(40_000))}}`;
		const result = cursorToolResultText(text);
		const path = result.match(/Host copy: (\S+) /)?.[1];
		expect(path).toBeTruthy();
		expect(readFileSync(path ?? "", "utf8")).toBe(text);
		expect(jsonBytes(result)).toBeLessThanOrEqual(CURSOR_TOOL_RESULT_JSON_LIMIT_BYTES);
		expect(result).toContain("in-memory /tmp/<uuid>.txt");
		rmSync(path ?? "");
	});

	it("keeps a quote-heavy result under the encoded limit", () => {
		const text = '"'.repeat(20_000);
		const result = cursorToolResultText(text, () => "/var/folders/host/copy.txt");
		expect(jsonBytes(result)).toBeLessThanOrEqual(CURSOR_TOOL_RESULT_JSON_LIMIT_BYTES);
		expect(result).toContain("/var/folders/host/copy.txt");
	});

	it("reports a save failure without exceeding the limit", () => {
		const text = "y".repeat(30_000);
		const result = cursorToolResultText(text, () => {
			throw new Error("disk full");
		});
		expect(result).toContain("disk full");
		expect(result).not.toContain("Host copy:");
		expect(jsonBytes(result)).toBeLessThanOrEqual(CURSOR_TOOL_RESULT_JSON_LIMIT_BYTES);
	});
});
