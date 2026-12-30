**A tiny Cloudflare Worker that redirects visitors based on an ordered membership list.** Each site keeps its own footer and styling.

### Following a link

Instead of linking directly to your friend, your "Next" link points to something like:

`https://ring.example.com/next/adam`

When someone clicks it:

1. The Worker looks up the `:slug` in the membership list.
2. It finds the next member, wrapping around at the end.
3. It returns an HTTP `302` redirect to that member's website.
4. The browser navigates there normally; no client-side JavaScript needed.

"Previous" works the same way, going backward.

### What you'd build

The worker serves a simple API:

| Route | Purpose |
|---|---|
| `/` | Ring homepage with members and joining instructions |
| `/next/:slug` | Redirect to the member after `:slug` |
| `/prev/:slug` | Redirect to the member before `:slug` |

Each website has the following data:

| Field | Purpose |
|---|---|
| `slug` | The website slug, used in the API as a lookup key |
| `url` | The URL of the member's website that will be redirected to |
| `name` | A friendly display name for the webring's homepage |
| `description` | A short description, included on the homepage |

### Where membership lives

Members are rows in a D1 database.

There is no current admin interface to manage memberships. Use direct queries against D1 to update.

### Important details

- **Use found (`302`)**, not permanent ones: the next destination can change when someone joins.
- **Redirect only to registered destinations**, not arbitrary URLs supplied by visitors.
- **Show an explicit error for unknown member IDs**, ideally with a link to the ring homepage.
