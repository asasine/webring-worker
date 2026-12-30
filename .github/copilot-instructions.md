# Copilot instructions for webring-worker

This is a TypeScript Cloudflare Worker bundled with Vite+ and managed with the Cloudflare CLI (`cf`). It uses D1 for membership and renders HTML in the Worker.

- Read [Architecture](../docs/ARCHITECTURE.md) for routes and data design, and [Contributing](../docs/CONTRIBUTING.md) for local setup.
- Request handlers and D1 queries are in [`src/index.tsx`](../src/index.tsx). The homepage and 404 renderers are in [`src/html.tsx`](../src/html.tsx).
- Platform references: [Cloudflare CLI](https://developers.cloudflare.com/cf/), [Cloudflare Vite plugin](https://developers.cloudflare.com/workers/vite-plugin/), and [D1 Worker API](https://developers.cloudflare.com/d1/worker-api/d1-database/).

## Local development

- Use `dev` mode and its local `DB` binding in [`cloudflare.config.ts`](../cloudflare.config.ts). Run `npm run db:migrate`, then `npm run dev`.
- To seed the local database, copy [`data/seed.example.sql`](../data/seed.example.sql) to the ignored `data/seed.sql` and run `npm run db:seed`. `npm run db:setup` runs both migration and seeding and requires that local seed file.
- For Worker changes, run `npm run check`, `npm test`, and `npm run build`. Check route and SQL changes against local D1; do not deploy or mutate remote databases unless explicitly requested.

## Preserve these behaviors

- Keep slugs as stable route keys. Redirect routes return `302` only to registered HTTP(S) destinations, and unknown slugs return the rendered `404` page.
- Keep ring ordering consistent between the homepage and redirects: ascending `sort`, then `id`. Next and previous must wrap at the ends. Use indexed lookups for redirects instead of loading the whole member list.
- Use `cf d1 migrations create` for new schema changes into [`migrations/`](../migrations/). Do not edit an already-applied migration or create a migration file directly.
