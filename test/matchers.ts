import type { DeeplyAllowMatchers } from "vite-plus/test";
import { expect } from "vite-plus/test";

type HeaderListEntries = Readonly<Record<string, DeeplyAllowMatchers<true | string | number>>>;

declare module "vitest" {
	interface Matchers<R extends void | Promise<void> = void | Promise<void>, T = unknown> {
		toHaveMatchingHeader(headerName: string, expected: HeaderListEntries): R;
	}
}

function parseHeaderList(header: string): Record<string, true | string> | null {
	if (!header.trim()) {
		return null;
	}
	const pattern =
		/\s*([!#$%&'*+.^`|~\w-]+)\s*(?:=\s*("(?:[^"\\]|\\.)*"|[!#$%&'*+.^`|~\w-]+)\s*)?(?:,|$)/y;
	const entries = new Map<string, true | string>();
	while (pattern.lastIndex < header.length) {
		const match = pattern.exec(header);
		if (!match) {
			return null;
		}
		const name = match[1].toLowerCase();
		if (entries.has(name)) {
			return null;
		}
		const value = match[2];
		entries.set(
			name,
			value === undefined
				? true
				: value.startsWith('"')
					? value.slice(1, -1).replaceAll(/\\(.)/g, "$1")
					: value,
		);
	}
	return Object.fromEntries(entries);
}

expect.extend({
	toHaveMatchingHeader(received: Response, headerName: string, expected: HeaderListEntries) {
		if (typeof received?.headers?.get !== "function") {
			throw new TypeError("toHaveMatchingHeader expects a Response");
		}
		const header = received.headers.get(headerName);
		const actual = header === null ? null : parseHeaderList(header);
		const normalized = Object.fromEntries(
			Object.entries(expected).map(
				([name, value]) =>
					[name.toLowerCase(), typeof value === "number" ? String(value) : value] as const,
			),
		);

		return {
			pass: actual !== null && this.equals(actual, normalized),
			message: () =>
				`Expected response ${this.isNot ? "not " : ""}to have ${headerName} entries ` +
				`${this.utils.printExpected(expected)}.\n` +
				`Received ${headerName}: ${this.utils.printReceived(header)}`,
			actual,
			expected: normalized,
		};
	},
});
