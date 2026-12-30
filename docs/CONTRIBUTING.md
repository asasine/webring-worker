# Contributing

## Local development

The `dev` environment uses a local D1 database bound as `DB`. Apply the schema before starting the Worker. You can insert seed data by copying [seed.example.sql](../data/seed.example.sql) into `seed.sql` and modifying it beforehand:

```sh
# optional: copy seed.example.sql -> seed.sql and modify
npm run db:setup
npx wrangler dev --env dev
```

Before deploying to Cloudflare, configure a separate `DB` binding for the deployment environment and apply the migrations there.
