import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const databaseId = "36335fe1-6439-48ff-96db-d908f25f2f44";
const cf = new URL("./bin/cf", import.meta.resolve("cf/package.json"));
const [, , action] = process.argv;
const local = ["--mode", "dev", "--local"];

function readSeed() {
	try {
		return readFileSync(new URL("../data/seed.sql", import.meta.url), "utf8");
	} catch (error) {
		if (error.code !== "ENOENT") {
			throw error;
		}
		throw new Error("Copy data/seed.example.sql to data/seed.sql before running db:seed.", {
			cause: error,
		});
	}
}

if (action !== "migrate" && action !== "seed") {
	throw new Error("Expected migrate or seed.");
}

const args =
	action === "migrate"
		? ["migrations", "apply", databaseId, ...local]
		: ["raw", databaseId, ...local, `--sql=${readSeed()}`];
const result = spawnSync(process.execPath, [fileURLToPath(cf), "d1", ...args], {
	stdio: "inherit",
});
if (result.error) {
	throw result.error;
}
if (result.signal) {
	throw new Error(`cf terminated by ${result.signal}`);
}
process.exitCode = result.status;
