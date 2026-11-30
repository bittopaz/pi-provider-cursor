import type { Model } from "@earendil-works/pi-ai";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { model, transcript } from "./cursor-stream-harness.js";

const sdk = vi.hoisted(() => ({
	create: vi.fn(),
	storeDirs: [] as string[],
}));

vi.mock("@cursor/sdk", () => ({
	Agent: { create: sdk.create },
	Cursor: { models: { list: vi.fn() } },
	emptyFs: () => ({ kind: "empty-fs" }),
	tempFs: (files?: Record<string, string>) => ({ kind: "temp-fs", files }),
	JsonlLocalAgentStore: class {
		rootDir: string;
		constructor(rootDir: string) {
			sdk.storeDirs.push(rootDir);
			this.rootDir = rootDir;
		}
	},
}));

import { cursorModelFromListItem } from "../src/cursor-models.js";
import { withMutedSdkOutput } from "../src/cursor-output.js";
import { resetCursorSession, setCursorToolSource, streamCursor } from "../src/cursor-provider.js";

describe("streamCursor", () => {
	beforeEach(async () => {
		sdk.create.mockReset();
		sdk.storeDirs.length = 0;
		setCursorToolSource(() => []);
		await resetCursorSession();
	});

	function finishedAgent(send: ReturnType<typeof vi.fn>) {
		sdk.create.mockResolvedValue({
			send,
			getUsage: async () => ({ usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 0 }, runs: [] }),
			[Symbol.asyncDispose]: async () => undefined,
		});
	}

	function listedModel(item: Parameters<typeof cursorModelFromListItem>[0]): Model<"cursor-sdk"> {
		const listed = cursorModelFromListItem(item);
		if (listed.type === "image" || listed.type === "classifier") throw new Error("expected a chat model");
		return {
			...model,
			id: listed.id,
			name: listed.name,
			reasoning: listed.reasoning,
			thinkingLevelMap: listed.thinkingLevelMap,
			samplingParams: listed.samplingParams,
		};
	}

	it("reports a missing API key and does not create an agent", async () => {
		const previous = process.env.CURSOR_API_KEY;
		delete process.env.CURSOR_API_KEY;
		try {
			const message = await streamCursor(model, transcript([
				{ role: "user", content: "hello", timestamp: 1 },
			])).result();
			expect(message.stopReason).toBe("error");
			expect(message.errorMessage).toContain("API key");
			expect(sdk.create).not.toHaveBeenCalled();
		} finally {
			if (previous === undefined) delete process.env.CURSOR_API_KEY;
			else process.env.CURSOR_API_KEY = previous;
		}
	});

	it("sends the selected thinking level as the catalog parameter", async () => {
		const send = vi.fn(async (_text: string, options?: { model?: unknown; onDelta?: (update: unknown) => void }) => ({
			wait: async () => ({ status: "finished", result: "ok" }),
			cancel: async () => undefined,
			options,
		}));
		finishedAgent(send);
		const thinkingModel = listedModel({
			id: "grok-4.7",
			displayName: "Grok 4.7",
			parameters: [{
				id: "reasoning_effort",
				values: [
					{ value: "low" },
					{ value: "medium" },
					{ value: "high" },
					{ value: "xhigh" },
				],
			}],
		});

		const selected = await streamCursor(thinkingModel, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key", reasoning: "high" }).result();
		expect(selected.stopReason).toBe("stop");
		const selection = { id: "grok-4.7", params: [{ id: "reasoning_effort", value: "high" }] };
		expect(sdk.create.mock.calls[0]?.[0].model).toEqual(selection);
		expect(send.mock.calls[0]?.[1]).toEqual({ model: selection, onDelta: expect.any(Function) });

		sdk.create.mockClear();
		finishedAgent(send);
		const omitted = await streamCursor(thinkingModel, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();
		expect(omitted.stopReason).toBe("stop");
		expect(sdk.create.mock.calls[0]?.[0].model).toEqual({ id: "grok-4.7" });

		const grok46 = listedModel({
			id: "grok-4.6",
			displayName: "Grok 4.6",
			parameters: [{
				id: "effort",
				values: [{ value: "low" }, { value: "medium" }, { value: "high" }, { value: "xhigh" }],
			}],
		});
		sdk.create.mockClear();
		finishedAgent(send);
		const effort = await streamCursor(grok46, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key", reasoning: "xhigh" }).result();
		expect(effort.stopReason).toBe("stop");
		expect(sdk.create.mock.calls[0]?.[0].model).toEqual({
			id: "grok-4.6",
			params: [{ id: "effort", value: "xhigh" }],
		});

		const deepseek = listedModel({
			id: "deepseek-v41-flash-1017",
			displayName: "DeepSeek",
			parameters: [{
				id: "reasoning_effort",
				values: [{ value: "none" }, { value: "low" }, { value: "high" }, { value: "max" }],
			}],
		});
		sdk.create.mockClear();
		finishedAgent(send);
		const off = await streamCursor(deepseek, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();
		expect(off.stopReason).toBe("stop");
		expect(sdk.create.mock.calls[0]?.[0].model).toEqual({
			id: "deepseek-v41-flash-1017",
			params: [{ id: "reasoning_effort", value: "none" }],
		});
	});

	it("sends fast=false on the Cursor agent when the catalog lists it", async () => {
		const send = vi.fn(async (_text: string, _options?: { model?: unknown; onDelta?: (update: unknown) => void }) => ({
			wait: async () => ({ status: "finished", result: "ok" }),
			cancel: async () => undefined,
		}));
		finishedAgent(send);
		const fastModel = listedModel({
			id: "grok-4.7",
			displayName: "Grok 4.7",
			parameters: [
				{ id: "reasoning_effort", values: [{ value: "high" }] },
				{ id: "fast", values: [{ value: "false" }, { value: "true" }] },
			],
		});

		const selected = await streamCursor(fastModel, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key", reasoning: "high" }).result();

		expect(selected.stopReason).toBe("stop");
		const selection = {
			id: "grok-4.7",
			params: [
				{ id: "reasoning_effort", value: "high" },
				{ id: "fast", value: "false" },
			],
		};
		expect(sdk.create.mock.calls[0]?.[0].model).toEqual(selection);
		expect(send.mock.calls[0]?.[1]).toEqual({ model: selection, onDelta: expect.any(Function) });
	});

	it("maps a text delta onto the assistant message", async () => {
		sdk.create.mockResolvedValue({
			send: vi.fn(async (_text: string, options: { onDelta: (args: { update: { type: "text-delta"; text: string } | { type: "model-call-completed"; modelCallId: string; usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number } } }) => void }) => {
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-1", usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "text-delta", text: "pong" } });
				return {
					wait: async () => ({ status: "finished", result: "pong" }),
					cancel: async () => undefined,
				};
			}),
			getUsage: async () => ({ usage: { inputTokens: 1, outputTokens: 1, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 2 }, runs: [] }),
			[Symbol.asyncDispose]: async () => undefined,
		});

		const message = await streamCursor(model, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();

		expect(message.stopReason).toBe("stop");
		expect(message.content).toEqual([{ type: "text", text: "pong" }]);
		expect(message.usage.output).toBe(1);
		expect(message.usage.totalTokens).toBe(2);
	});

	it("sums every model call for spend and keeps the last call as context size", async () => {
		sdk.create.mockResolvedValue({
			send: vi.fn(async (_text: string, options: { onDelta: (args: { update: { type: "text-delta"; text: string } | { type: "model-call-completed"; modelCallId: string; usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number } } }) => void }) => {
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-1", usage: { inputTokens: 1000, outputTokens: 10, cacheReadTokens: 400, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-2", usage: { inputTokens: 1200, outputTokens: 20, cacheReadTokens: 500, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "text-delta", text: "done" } });
				return {
					wait: async () => ({
						status: "finished",
						result: "done",
						usage: { inputTokens: 908596, outputTokens: 16228, cacheReadTokens: 837248, cacheWriteTokens: 0, totalTokens: 924824 },
					}),
					cancel: async () => undefined,
				};
			}),
			getUsage: async () => ({
				usage: { inputTokens: 908596, outputTokens: 16228, cacheReadTokens: 837248, cacheWriteTokens: 0, totalTokens: 924824 },
				cost: { rawCostCents: 0, chargedCents: 50 },
				runs: [],
			}),
			[Symbol.asyncDispose]: async () => undefined,
		});

		const message = await streamCursor(model, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();

		expect(message.usage.totalTokens).toBe(1220);
		expect(message.usage.input).toBe(1300);
		expect(message.usage.output).toBe(30);
		expect(message.usage.cacheRead).toBe(900);
		expect(message.usage.cost.total).toBe(0.5);
		expect(message.usage.cost.totalFromProvider).toBe(true);
	});

	it("estimates catalog cost when Cursor billing is unavailable", async () => {
		const grok = {
			...model,
			id: "grok-4.6",
			cost: { input: 2, output: 6, cacheRead: 0.5, cacheWrite: 0 },
		};
		sdk.create.mockResolvedValue({
			send: vi.fn(async (_text: string, options: { onDelta: (args: { update: { type: "text-delta"; text: string } | { type: "model-call-completed"; modelCallId: string; usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; reasoningTokens?: number } } }) => void }) => {
				options.onDelta({
					update: {
						type: "model-call-completed",
						modelCallId: "call-1",
						usage: { inputTokens: 3347, outputTokens: 17, cacheReadTokens: 1280, cacheWriteTokens: 0, reasoningTokens: 16 },
					},
				});
				options.onDelta({ update: { type: "text-delta", text: "pong" } });
				return {
					wait: async () => ({ status: "finished", result: "pong" }),
					cancel: async () => undefined,
				};
			}),
			getUsage: async () => {
				throw new Error("[feature_unavailable] This feature is not available for your account");
			},
			[Symbol.asyncDispose]: async () => undefined,
		});

		const message = await streamCursor(grok, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();

		const total = (2 * 2067 + 6 * 17 + 0.5 * 1280) / 1_000_000;
		expect(message.stopReason).toBe("stop");
		expect(message.usage.input).toBe(2067);
		expect(message.usage.cacheRead).toBe(1280);
		expect(message.usage.output).toBe(17);
		expect(message.usage.cost.total).toBeCloseTo(total, 10);
		expect(message.usage.cost.totalFromProvider).not.toBe(true);
	});

	it("prices every model call from the catalog when Cursor billing is unavailable", async () => {
		const grok = {
			...model,
			id: "grok-4.6",
			cost: { input: 2, output: 6, cacheRead: 0.5, cacheWrite: 0 },
		};
		sdk.create.mockResolvedValue({
			send: vi.fn(async (_text: string, options: { onDelta: (args: { update: { type: "text-delta"; text: string } | { type: "model-call-completed"; modelCallId: string; usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number; reasoningTokens?: number } } }) => void }) => {
				options.onDelta({
					update: {
						type: "model-call-completed",
						modelCallId: "call-1",
						usage: { inputTokens: 1000, outputTokens: 10, cacheReadTokens: 400, cacheWriteTokens: 0, reasoningTokens: 4 },
					},
				});
				options.onDelta({
					update: {
						type: "model-call-completed",
						modelCallId: "call-2",
						usage: { inputTokens: 1200, outputTokens: 20, cacheReadTokens: 500, cacheWriteTokens: 0, reasoningTokens: 6 },
					},
				});
				options.onDelta({ update: { type: "text-delta", text: "done" } });
				return {
					wait: async () => ({ status: "finished", result: "done" }),
					cancel: async () => undefined,
				};
			}),
			getUsage: async () => {
				throw new Error("[feature_unavailable] This feature is not available for your account");
			},
			[Symbol.asyncDispose]: async () => undefined,
		});

		const message = await streamCursor(grok, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();

		const total = (2 * 1300 + 6 * 30 + 0.5 * 900) / 1_000_000;
		expect(message.usage.input).toBe(1300);
		expect(message.usage.output).toBe(30);
		expect(message.usage.cacheRead).toBe(900);
		expect(message.usage.reasoning).toBe(10);
		expect(message.usage.totalTokens).toBe(1220);
		expect(message.usage.cost.total).toBeCloseTo(total, 10);
		expect(message.usage.cost.totalFromProvider).not.toBe(true);
	});

	it("keeps the summed prompt when the calls exceed the context window", async () => {
		const grok = {
			...model,
			id: "grok-4.7",
			contextWindow: 500_000,
			cost: { input: 2, output: 6, cacheRead: 0.5, cacheWrite: 0 },
		};
		sdk.create.mockResolvedValue({
			send: vi.fn(async (_text: string, options: { onDelta: (args: { update: { type: "text-delta"; text: string } | { type: "model-call-completed"; modelCallId: string; usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number } } }) => void }) => {
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-1", usage: { inputTokens: 400_000, outputTokens: 10, cacheReadTokens: 350_000, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-2", usage: { inputTokens: 400_000, outputTokens: 20, cacheReadTokens: 350_000, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "text-delta", text: "done" } });
				return { wait: async () => ({ status: "finished", result: "done" }), cancel: async () => undefined };
			}),
			getUsage: async () => {
				throw new Error("billing unavailable");
			},
			[Symbol.asyncDispose]: async () => undefined,
		});

		const message = await streamCursor(grok, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();

		const spend = (2 * 100_000 + 6 * 30 + 0.5 * 700_000) / 1_000_000;
		expect(message.usage.input + message.usage.cacheRead).toBe(800_000);
		expect(message.usage.output).toBe(30);
		expect(message.usage.totalTokens).toBe(400_020);
		expect(message.usage.cost.total).toBeCloseTo(spend, 10);
	});

	it("reports a prompt past the window when the last call does not fit", async () => {
		const grok = { ...model, contextWindow: 500_000 };
		sdk.create.mockResolvedValue({
			send: vi.fn(async (_text: string, options: { onDelta: (args: { update: { type: "text-delta"; text: string } | { type: "model-call-completed"; modelCallId: string; usage: { inputTokens: number; outputTokens: number; cacheReadTokens: number; cacheWriteTokens: number } } }) => void }) => {
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-1", usage: { inputTokens: 600_000, outputTokens: 10, cacheReadTokens: 100_000, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "model-call-completed", modelCallId: "call-2", usage: { inputTokens: 600_000, outputTokens: 10, cacheReadTokens: 100_000, cacheWriteTokens: 0 } } });
				options.onDelta({ update: { type: "text-delta", text: "done" } });
				return { wait: async () => ({ status: "finished", result: "done" }), cancel: async () => undefined };
			}),
			getUsage: async () => {
				throw new Error("billing unavailable");
			},
			[Symbol.asyncDispose]: async () => undefined,
		});

		const message = await streamCursor(grok, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key" }).result();

		expect(message.usage.input + message.usage.cacheRead).toBeGreaterThan(500_000);
	});

	it("keeps going when abort cancellation fails", async () => {
		const controller = new AbortController();
		let releaseWait: (() => void) | undefined;
		const waitStarted = new Promise<void>((resolve) => {
			releaseWait = resolve;
		});
		sdk.create.mockResolvedValue({
			send: vi.fn(async () => ({
				wait: async () => {
					releaseWait?.();
					await new Promise((resolve) => setTimeout(resolve, 20));
					return { status: "cancelled" };
				},
				cancel: () => Promise.reject(new Error("store failed")),
			})),
			getUsage: async () => ({ usage: { inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, totalTokens: 0 }, runs: [] }),
			[Symbol.asyncDispose]: async () => undefined,
		});

		const pending = streamCursor(model, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey: "test-key", signal: controller.signal }).result();
		await waitStarted;
		controller.abort();
		const message = await pending;
		expect(message.stopReason).toBe("aborted");
	});

	it("forwards terminal redraws and drops plain sdk logs", async () => {
		const chunks: string[] = [];
		const saved = process.stdout.write;
		function recordWrite(this: unknown, chunk: string | Uint8Array): boolean {
			if (this === undefined) throw new TypeError("kWriteMonkeyPatchDefense");
			chunks.push(typeof chunk === "string" ? chunk : Buffer.from(chunk).toString("utf8"));
			return true;
		}
		process.stdout.write = recordWrite as typeof process.stdout.write;
		try {
			await withMutedSdkOutput(async () => {
				process.stdout.write("sdk log\n");
				process.stdout.write("\u001b[1Aredraw");
				console.log("hidden");
			});
		} finally {
			process.stdout.write = saved;
		}
		expect(chunks).toEqual(["\u001b[1Aredraw"]);
	});

	it("removes the API key from a failed run", async () => {
		const apiKey = "sk-test-secret";
		sdk.create.mockRejectedValue(new Error(`rejected ${apiKey}`));
		const message = await streamCursor(model, transcript([
			{ role: "user", content: "ping", timestamp: 1 },
		]), { apiKey }).result();
		expect(message.stopReason).toBe("error");
		expect(message.errorMessage).toContain("[redacted]");
		expect(message.errorMessage).not.toContain(apiKey);
	});
});
