# Contributing

## Local development

Use a supported Node.js version: 22.19+ on the 22.x line, 24.11+ on the 24.x line, or 26+. Install from the lockfile, generate Worker types, and apply the D1 schema before starting the Worker:

```sh
npm ci
npm exec -- cf workers types
npm run db:migrate
npm run dev
```

The `dev` mode uses a local simulation of the `DB` binding. To load sample members, copy [data/seed.example.sql](../data/seed.example.sql) to `data/seed.sql` and run `npm run db:seed`. `npm run db:setup` applies migrations and then seeds; it requires the copied file. All three scripts use local D1 state, not the production database.

Run `npm run check` for generated types, formatting, and lint checks, `npm test` for isolated Worker/D1 tests, and `npm run build` for a local bundle. `npm run format` applies formatting.

Production deployment is separate. Do not run `npm run deploy` or target remote D1 while developing locally.
