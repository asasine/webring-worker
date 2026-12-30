import type { Context } from "hono";
import { Hono } from "hono/tiny";
import { Homepage, MemberNotFound } from "./components";

type AppEnv = { Bindings: Cloudflare.Env };
interface Member {
	slug: string;
	url: string;
	name: string;
	description: string;
}

const MEMBER_URL = "SELECT url FROM members WHERE slug = ?1";

// Seek within the tied sort key separately so D1 can use both index columns.
const NEXT_URL = `
	SELECT COALESCE(
		(SELECT url FROM members
		 WHERE sort = origin.sort AND id > origin.id
		 ORDER BY id LIMIT 1),
		(SELECT url FROM members
		 WHERE sort > origin.sort
		 ORDER BY sort, id LIMIT 1),
		(SELECT url FROM members ORDER BY sort, id LIMIT 1)
	) AS url
	FROM members AS origin
	WHERE origin.slug = ?1`;

const PREV_URL = `
	SELECT COALESCE(
		(SELECT url FROM members
		 WHERE sort = origin.sort AND id < origin.id
		 ORDER BY id DESC LIMIT 1),
		(SELECT url FROM members
		 WHERE sort < origin.sort
		 ORDER BY sort DESC, id DESC LIMIT 1),
		(SELECT url FROM members ORDER BY sort DESC, id DESC LIMIT 1)
	) AS url
	FROM members AS origin
	WHERE origin.slug = ?1`;

function websiteUrl(value: string): URL | null {
	const url = URL.parse(value);
	return url?.protocol === "https:" || url?.protocol === "http:" ? url : null;
}

async function homepage(c: Context<AppEnv>): Promise<Response> {
	const { results } = await c.env.DB.prepare(
		"SELECT slug, url, name, description FROM members ORDER BY sort, id",
	).all<Member>();

	const members = results.map(({ url, ...member }) => ({
		...member,
		href: websiteUrl(url)?.href ?? null,
	}));

	return c.html(<Homepage members={members} />);
}

function memberRoute(query: string) {
	return async (c: Context<AppEnv>) => {
		const { slug } = c.req.param();
		const destination = await c.env.DB.prepare(query).bind(slug).first<string>("url");
		if (destination === null) {
			return c.html(<MemberNotFound />, 404);
		}

		const url = websiteUrl(destination);
		if (!url) {
			console.error("Registered member has an invalid HTTP(S) destination");
			return new Response("Invalid member destination", { status: 500 });
		}

		return Response.redirect(url.href, 302);
	};
}

export const app = new Hono<AppEnv>()
	.use(async (c, next) => {
		await next();
		if (c.res.status === 200 || c.res.status === 302) {
			// 5 minutes in browser before hitting Cloudflare
			// 1 day in Cloudflare before hitting Worker
			c.header("Cache-Control", "public, max-age=300, s-maxage=86400");
			c.header("Cache-Tag", "webring");
		} else {
			c.header("Cache-Control", "no-store");
		}
	})
	.get("/", homepage)
	.get("/:slug", memberRoute(MEMBER_URL))
	.get("/:slug/next", memberRoute(NEXT_URL))
	.get("/:slug/prev", memberRoute(PREV_URL))
	.notFound(() => new Response("Not Found", { status: 404 }));

export default app satisfies ExportedHandler<AppEnv["Bindings"]>;
