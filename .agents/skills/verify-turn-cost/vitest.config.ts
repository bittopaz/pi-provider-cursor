import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: [".agents/skills/verify-turn-cost/turn-cost.test.ts"],
		fileParallelism: false,
		maxWorkers: 1,
	},
});
