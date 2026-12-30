**A tiny Cloudflare Worker that redirects visitors based on an ordered membership list.** Each site keeps its own footer and styling.

### Following a link

Instead of linking directly to your friend, your "Next" link points to something like:

`https://ring.example.com/adam/next`

When someone clicks it:

1. The Worker looks up the `:slug` in the membership list.
2. It finds the next member, wrapping around at the end.
3. It returns an HTTP `302` redirect to that member's website.
4. The browser navigates there normally; no client-side JavaScript needed.

"Previous" works the same way, going backward.

### What you'd build

The worker serves a simple API:

| Route         | Purpose                                             |
| ------------- | --------------------------------------------------- |
| `/`           | Ring homepage with members and joining instructions |
| `/:slug`      | Redirect to the member identified by `:slug`        |
| `/:slug/next` | Redirect to the member after `:slug`                |
| `/:slug/prev` | Redirect to the member before `:slug`               |

Each website has the following data:

| Field         | Purpose                                              |
| ------------- | ---------------------------------------------------- |
| `slug`        | Unique website slug, used in the API as a lookup key |
| `url`         | The HTTP or HTTPS URL of the member's website        |
| `sort`        | Sortable key; the ring follows ascending order       |
| `name`        | A friendly display name for the webring's homepage   |
| `description` | A short description, included on the homepage        |

### Where membership lives

Members are rows in the D1 `members` table.

The ring is ordered by `sort`, with `id` breaking ties. Next and previous redirects use the index on `(sort, id)` to find a single destination, wrapping to the first or last member as needed.

There is no current admin interface to manage memberships. Use direct queries against D1 to update.

### Important details

- **Use found (`302`)**, not permanent ones: the next destination can change when someone joins.
- **Redirect only to registered destinations**, not arbitrary URLs supplied by visitors.

### HTML

The worker also provides a simple website that lists the webring members. The homepage and 404 page are rendered from compile-time Askama templates in [templates](../templates/).
