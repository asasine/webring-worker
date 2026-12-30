# Copilot instructions for webring-worker

This is a Rust Cloudflare Worker compiled to `wasm32-unknown-unknown`. It uses `worker::Router`, D1 for membership, and Askama for HTML.

- Read [Architecture](../docs/ARCHITECTURE.md) for routes and data design, and [Contributing](../docs/CONTRIBUTING.md) for local setup.
- Request handlers and D1 queries are in [`src/lib.rs`](../src/lib.rs). The homepage and 404 templates are in [`templates/`](../templates/).
- Platform references: [Rust Workers](https://developers.cloudflare.com/workers/languages/rust/), [D1 Worker API](https://developers.cloudflare.com/d1/worker-api/d1-database/), and [Askama template syntax](https://askama.rs/en/stable/template_syntax.html).

## Local development

- Use the `dev` environment and its local `DB` binding in [`wrangler.toml`](../wrangler.toml). Run `npm run db:migrate`, then `npx wrangler dev --env dev`.
- To seed the local database, copy [`data/seed.example.sql`](../data/seed.example.sql) to the ignored `data/seed.sql` and run `npm run db:seed`. `npm run db:setup` runs both migration and seeding and requires that local seed file.
- For Rust changes, run `cargo fmt -- --check` and `cargo check --target wasm32-unknown-unknown`. Check route and SQL changes against local D1; do not deploy or mutate remote databases unless explicitly requested.

## Preserve these behaviors

- Keep slugs as stable route keys. Redirect routes return `302` only to registered HTTP(S) destinations, and unknown slugs return the rendered `404` page.
- Keep ring ordering consistent between the homepage and redirects: ascending `sort`, then `id`. Next and previous must wrap at the ends. Use indexed lookups for redirects instead of loading the whole member list.
- Put schema changes in new numbered D1 migrations in [`migrations/`](../migrations/). Do not edit an already-applied migration; Wrangler's `--force` skips confirmation and does not replay migrations.
