import { html } from "hono/html";
import type { PropsWithChildren } from "hono/jsx";

interface HomepageMember {
	slug: string;
	href: string | null;
	name: string;
	description: string;
}

interface HomepageProps {
	members: ReadonlyArray<HomepageMember>;
}

function Layout({ title, children }: PropsWithChildren<{ title: string }>) {
	return html`<!doctype html>
		<html lang="en">
			<head>
				<meta charset="utf-8" />
				<title>${title}</title>
			</head>
			<body>
				${children}
			</body>
		</html>`;
}

export function Homepage({ members }: HomepageProps) {
	const children = members.length ? (
		<ul>
			{members.map(({ slug, href, name, description }) => (
				<li key={slug}>
					{href ? <a href={href}>{name}</a> : name}: {description}
				</li>
			))}
		</ul>
	) : (
		<p>No members yet.</p>
	);
	return (
		<Layout title="Webring">
			<h1>Webring</h1>
			<p>To join, ask the webring maintainer to add your site.</p>
			{children}
		</Layout>
	);
}

export function MemberNotFound() {
	return (
		<Layout title="Not a member">
			<h1>Not a member</h1>
			<p>
				<a href="/">Back to the webring</a>
			</p>
		</Layout>
	);
}
