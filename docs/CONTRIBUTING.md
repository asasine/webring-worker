# Contributing

## Local development

The `dev` environment uses a local D1 database bound as `DB`. Apply the schema before starting the Worker. You can insert seed data by modifying the [seed.sql](../data/seed.sql) script beforehand:

```sh
npm run db:setup
npx wrangler dev --env dev
```

Before deploying to Cloudflare, configure a separate `DB` binding for the deployment environment and apply the migrations there.
