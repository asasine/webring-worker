import { expect, it } from "vite-plus/test";

function response(value: string, headerName = "Cache-Control") {
	return new Response(null, { headers: { [headerName]: value } });
}

it("compares list entries regardless of order, whitespace, name casing, or numeric quoting", () => {
	expect(response('S-MaxAge = "86400", PUBLIC , max-age = 0')).toHaveMatchingHeader(
		"Cache-Control",
		{
			public: true,
			"max-age": 0,
			"s-maxage": 86_400,
		},
	);
});

it("requires the exact entry set and values, including under negation", () => {
	expect(response("public, max-age=60")).not.toHaveMatchingHeader("Cache-Control", {
		public: true,
		"max-age": 0,
	});
	expect(response("public, max-age=60, no-store")).not.toHaveMatchingHeader("Cache-Control", {
		public: true,
		"max-age": 60,
	});
	expect(response("public")).not.toHaveMatchingHeader("Cache-Control", {
		public: true,
		"max-age": 60,
	});
	expect(() =>
		expect(response("no-store")).not.toHaveMatchingHeader("Cache-Control", { "no-store": true }),
	).toThrow();
});

it("supports asymmetric predicates without relaxing the exact entry set", () => {
	const expected = { "max-age": expect.toSatisfy((age: string) => Number(age) > 0) };

	for (const age of [1, 60, 3600]) {
		expect(response(`max-age=${age}`)).toHaveMatchingHeader("Cache-Control", expected);
	}
	for (const age of ["0", "-1", "invalid"]) {
		expect(response(`max-age=${age}`)).not.toHaveMatchingHeader("Cache-Control", expected);
	}
	expect(response("max-age=60, no-store")).not.toHaveMatchingHeader("Cache-Control", expected);
	expect(() =>
		expect(response("max-age=60")).not.toHaveMatchingHeader("Cache-Control", expected),
	).toThrow();
});

it("matches other named headers, combined field lines, and case-insensitive header names", () => {
	expect(response("Keep-Alive, Upgrade", "Connection")).toHaveMatchingHeader("connection", {
		upgrade: true,
		"keep-alive": true,
	});

	const combined = response("timeout=5", "Keep-Alive");
	combined.headers.append("Keep-Alive", "max=100");
	expect(combined).toHaveMatchingHeader("KEEP-ALIVE", { timeout: 5, max: 100 });
	expect(combined).not.toHaveMatchingHeader("Cache-Control", { timeout: 5, max: 100 });
});

it("can be used as an asymmetric matcher in nested assertions", () => {
	expect({ result: response("max-age=60") }).toEqual({
		result: expect.toHaveMatchingHeader("Cache-Control", {
			"max-age": expect.toSatisfy((age: string) => Number(age) > 0),
		}),
	});
	expect({ result: response("max-age=0") }).not.toEqual({
		result: expect.toHaveMatchingHeader("Cache-Control", {
			"max-age": expect.toSatisfy((age: string) => Number(age) > 0),
		}),
	});
});

it("preserves quoted commas, escaped quotes, and case-sensitive entry values", () => {
	expect(
		response(String.raw`private="Set-Cookie, Authorization", example="a\"b"`),
	).toHaveMatchingHeader("Cache-Control", {
		private: "Set-Cookie, Authorization",
		example: 'a"b',
	});
	expect(response('private="Set-Cookie"')).not.toHaveMatchingHeader("Cache-Control", {
		private: "set-cookie",
	});
});

it("rejects missing or malformed headers and reports the received header on failure", () => {
	expect(new Response()).not.toHaveMatchingHeader("Cache-Control", { "no-store": true });
	expect(response("")).not.toHaveMatchingHeader("Cache-Control", {});
	expect(response("max-age=")).not.toHaveMatchingHeader("Cache-Control", { "max-age": 0 });
	expect(response("max-age=0, max-age=60")).not.toHaveMatchingHeader("Cache-Control", {
		"max-age": 60,
	});
	expect(() =>
		expect(response("max-age=60", "Keep-Alive")).toHaveMatchingHeader("Keep-Alive", {
			"max-age": 0,
		}),
	).toThrow(/Received Keep-Alive:.*max-age=60/);
	expect(() =>
		expect("no-store").toHaveMatchingHeader("Cache-Control", { "no-store": true }),
	).toThrow(/toHaveMatchingHeader expects a Response/);
});
