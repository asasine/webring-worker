import type { readD1Migrations } from "@cloudflare/vitest-plugin";
import { applyD1Migrations } from "cloudflare:test";
import { env, exports } from "cloudflare:workers";
import { testClient } from "hono/testing";
import { beforeAll, beforeEach, expect, inject, it } from "vite-plus/test";
import { app } from "../src/index";

declare module "vitest" {
	interface ProvidedContext {
		d1Migrations: Awaited<ReturnType<typeof readD1Migrations>>;
	}
}

const client = testClient(app, env);
const member = client[":slug"];

beforeAll(async () => {
	await applyD1Migrations(env.DB, inject("d1Migrations"));
});

beforeEach(async () => {
	await env.DB.prepare("DELETE FROM members").run();
});

function get(path: string) {
	return exports.default.fetch(`https://ring.example.test${path}`, { redirect: "manual" });
}

async function seedRing() {
	await env.DB.exec(
		"INSERT INTO members (id, slug, url, sort, name, description) VALUES " +
			"(1, 'last', 'https://last.example.test/', 'b', 'Last', 'Last site'), " +
			"(2, 'first', 'https://first.example.test/', 'a', 'First', 'First site'), " +
			"(3, 'middle', 'http://middle.example.test/page', 'a', 'Middle', 'Middle site')",
	);
}

it("renders the empty homepage", async () => {
	const response = await client.index.$get();
	expect(response.status).toBe(200);
	expect(response.headers.get("Content-Type")?.toLowerCase()).toBe("text/html; charset=utf-8");
	expect(await response.text()).toContain("No members yet.");
});

it("renders the member list in ring order", async () => {
	await seedRing();

	const response = await client.index.$get();
	expect(response.status).toBe(200);
	const html = await response.text();
	expect(html).toContain("To join");
	expect(html.match(/<li>.*?<\/li>/g)).toEqual([
		'<li><a href="https://first.example.test/">First</a>: First site</li>',
		'<li><a href="http://middle.example.test/page">Middle</a>: Middle site</li>',
		'<li><a href="https://last.example.test/">Last</a>: Last site</li>',
	]);
});

it("renders HTML-sensitive member values as text and preserves the link URL", async () => {
	await env.DB.prepare(
		"INSERT INTO members (slug, url, sort, name, description) VALUES (?1, ?2, ?3, ?4, ?5)",
	)
		.bind("example", "https://example.test/?a=1&b=2", "a", "A & B", "A < B")
		.run();

	const response = await client.index.$get();
	expect(await response.text()).toContain(
		'<li><a href="https://example.test/?a=1&amp;b=2">A &amp; B</a>: A &lt; B</li>',
	);
});

it("redirects to members directly, across tied sort keys, and across both ring ends", async () => {
	await seedRing();

	const cases = [
		["direct", "middle", "http://middle.example.test/page"],
		["next", "first", "http://middle.example.test/page"],
		["prev", "middle", "https://first.example.test/"],
		["next", "middle", "https://last.example.test/"],
		["prev", "last", "http://middle.example.test/page"],
		["next", "last", "https://first.example.test/"],
		["prev", "first", "https://last.example.test/"],
	] as const;
	for (const [direction, slug, destination] of cases) {
		const route = direction === "direct" ? member : member[direction];
		const response = await route.$get({ param: { slug } });
		expect(response.status, `${slug} ${direction}`).toBe(302);
		expect(response.headers.get("Location"), `${slug} ${direction}`).toBe(destination);
	}
});

it("wraps both directions to the only member", async () => {
	await seedRing();
	await env.DB.prepare("DELETE FROM members WHERE slug != 'first'").run();

	for (const direction of ["next", "prev"] as const) {
		const response = await member[direction].$get({ param: { slug: "first" } });
		expect(response.status, direction).toBe(302);
		expect(response.headers.get("Location"), direction).toBe("https://first.example.test/");
	}
});

it("renders a 404 for unknown slugs without wrapping to an existing member", async () => {
	await seedRing();

	for (const path of ["/unknown", "/unknown/next", "/unknown/prev"]) {
		const response = await get(path);
		expect(response.status, path).toBe(404);
		expect(response.headers.get("Content-Type")?.toLowerCase(), path).toBe(
			"text/html; charset=utf-8",
		);
		expect(response.headers.get("Location"), path).toBeNull();
		expect(await response.text()).toContain("<h1>Not a member</h1>");
	}
});

it("does not link or redirect to invalid or non-HTTP(S) destinations", async () => {
	await env.DB.exec(
		"INSERT INTO members (slug, url, sort, name, description) VALUES " +
			"('malformed', 'not a URL', 'a', 'Malformed', 'No URL'), " +
			"('unsupported', 'ftp://example.test/', 'b', 'Unsupported', 'Wrong scheme')",
	);

	const html = await (await get("/")).text();
	expect(html).toContain("<li>Malformed: No URL</li>");
	expect(html).toContain("<li>Unsupported: Wrong scheme</li>");
	for (const path of ["/malformed", "/unsupported", "/unsupported/prev"]) {
		const response = await get(path);
		expect(response.status, path).toBe(500);
		expect(response.headers.get("Location"), path).toBeNull();
	}
});

it("does not redirect unsupported paths", async () => {
	await seedRing();

	for (const path of ["/first/other", "/first/", "//"]) {
		const response = await get(path);
		expect(response.status, path).toBe(404);
		expect(await response.text(), path).toBe("Not Found");
	}
});

it("returns a route 404 for POST to a registered member", async () => {
	await seedRing();

	const response = await exports.default.fetch("https://ring.example.test/first", {
		method: "POST",
		redirect: "manual",
	});
	expect(response.status).toBe(404);
	expect(response.headers.get("Location")).toBeNull();
	expect(await response.text()).toBe("Not Found");
});

it("returns HEAD responses with GET status and headers but no body", async () => {
	await seedRing();

	for (const path of ["/", "/first/next", "/unknown"]) {
		const getResponse = await get(path);
		const headResponse = await exports.default.fetch(`https://ring.example.test${path}`, {
			method: "HEAD",
			redirect: "manual",
		});
		expect(headResponse.status, path).toBe(getResponse.status);
		expect(headResponse.headers.get("Location"), path).toBe(getResponse.headers.get("Location"));
		expect(headResponse.headers.get("Content-Type"), path).toBe(
			getResponse.headers.get("Content-Type"),
		);
		expect(await headResponse.text(), path).toBe("");
	}
});
