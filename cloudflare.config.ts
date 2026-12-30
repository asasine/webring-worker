import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.tsx" with { type: "cf-worker" };

export default defineConfig({
	worker: {
		name: "webring",
		compatibilityDate: "2026-12-30",
		entrypoint,
		cache: { enabled: true },
		observability: {
			logs: { enabled: true },
			traces: { enabled: true, headSamplingRate: 0.05 },
			issues: { enabled: true },
		},
		env: {
			DB: bindings.d1({
				id: "36335fe1-6439-48ff-96db-d908f25f2f44",
				dev: {
					remote: false,
				},
			}),
		},
		domains: ["webring.sasine.net"],
	},
});
