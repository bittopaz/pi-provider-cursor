import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		include: [".agents/skills/footer-cost/footer.test.ts"],
		fileParallelism: false,
		maxWorkers: 1,
	},
});
