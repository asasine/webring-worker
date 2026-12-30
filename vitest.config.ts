import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflareTest({ config: true, remoteBindings: false })],
	test: {
		provide: {
			d1Migrations: await readD1Migrations(fileURLToPath(new URL("./migrations", import.meta.url))),
		},
	},
});
