use askama::Template;
use serde::Deserialize;
use worker::*;

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    Router::new()
        .get_async("/", |_, ctx| index(ctx))
        .get_async("/:slug/next", |_, ctx| redirect_member(ctx, NEXT_URL))
        .get_async("/:slug/prev", |_, ctx| redirect_member(ctx, PREV_URL))
        .get_async("/:slug", |_, ctx| redirect_member(ctx, MEMBER_URL))
        .run(req, env)
        .await
}

/// Query for a member's URL based on a slug (arg `1`);
const MEMBER_URL: &str = "SELECT url FROM members WHERE slug = ?1";

/// Query for the next member's URL based on a current member's slug (arg `1`).
// Seek within a tied sort key separately so SQLite can use both index columns.
const NEXT_URL: &str = "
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
    WHERE origin.slug = ?1";

/// Query for the previous member's URL based on a current member's slug (arg `1`).
const PREV_URL: &str = "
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
    WHERE origin.slug = ?1";

#[derive(Deserialize)]
struct Member {
    url: String,
    name: String,
    description: String,
}

fn website_url(url: &str) -> Result<Url> {
    let url = Url::parse(url)?;
    if !matches!(url.scheme(), "http" | "https") {
        return Err(Error::RustError(
            "Member must use an HTTP or HTTPS URL".into(),
        ));
    }
    Ok(url)
}

async fn all_members(ctx: &RouteContext<()>) -> Result<Vec<Member>> {
    ctx.d1("DB")?
        .prepare("SELECT url, name, description FROM members ORDER BY sort, id")
        .all()
        .await?
        .results()
}

async fn index(ctx: RouteContext<()>) -> Result<Response> {
    let members = all_members(&ctx).await?;
    render_html(Index { members: &members })
}

#[derive(Template)]
#[template(path = "index.html")]
struct Index<'a> {
    members: &'a [Member],
}

#[derive(Template)]
#[template(path = "not_found.html")]
struct NotFound;

/// Renders a [`Template`] into an appropriate [`Response`].
fn render_html(template: impl Template) -> Result<Response> {
    let html = template
        .render()
        .map_err(|error| Error::RustError(format!("Failed to render template: {error}")))?;

    Response::from_html(html)
}

/// A member was not found.
#[derive(Debug)]
struct MemberNotFound;
impl MemberNotFound {
    fn into_response(self) -> Result<Response> {
        Ok(render_html(NotFound)?.with_status(404))
    }
}

/// Get a redirect 302 response from a `slug` request route parameter.
async fn redirect_member(ctx: RouteContext<()>, query: &str) -> Result<Response> {
    let slug = ctx.param("slug").expect("static route");
    let url = ctx
        .d1("DB")?
        .prepare(query)
        .bind(&[slug.as_str().into()])?
        .first::<String>(Some("url"))
        .await?;

    match url {
        Some(url) => Response::redirect_with_status(website_url(&url)?, 302),
        None => MemberNotFound.into_response(),
    }
}
