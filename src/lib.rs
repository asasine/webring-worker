use maud::{html, DOCTYPE};
use serde::Deserialize;
use worker::*;

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    Router::new()
        .get_async("/", |_, ctx| homepage(ctx))
        .get_async("/:slug/next", |_, ctx| redirect_member(ctx, 1))
        .get_async("/:slug/prev", |_, ctx| redirect_member(ctx, -1))
        .get_async("/:slug", |_, ctx| redirect_member(ctx, 0))
        .run(req, env)
        .await
}

#[derive(Deserialize)]
struct Member {
    slug: String,
    url: String,
    name: String,
    description: String,
}

impl Member {
    fn website_url(&self) -> Result<Url> {
        let url = Url::parse(&self.url)?;
        if !matches!(url.scheme(), "http" | "https") {
            return Err(Error::RustError(format!(
                "Member {} must use an HTTP or HTTPS URL",
                self.slug
            )));
        }
        Ok(url)
    }
}

async fn load_members(ctx: &RouteContext<()>) -> Result<Vec<Member>> {
    ctx.d1("DB")?
        .prepare("SELECT slug, url, name, description FROM members ORDER BY sort, id")
        .all()
        .await?
        .results()
}

async fn homepage(ctx: RouteContext<()>) -> Result<Response> {
    let members = load_members(&ctx).await?;
    let page = html! {
        (DOCTYPE)
        html lang="en" {
            head {
                meta charset="utf-8";
                title { "Webring" }
            }
            body {
                h1 { "Webring" }
                p { "To join, asm the webring maintainer to add your site. "}
                @if members.is_empty() {
                    p { "No members yet." }
                } @else {
                    ul {
                        @for member in &members {
                            @let url = member.website_url()?;
                            li {
                                a href=(url.as_str()) { (&member.name) }
                                ": " (&member.description)
                            }
                        }
                    }
                }
            }
        }
    };

    Response::from_html(String::from(page))
}

#[derive(Debug)]
struct MemberNotFound;
impl MemberNotFound {
    fn into_response(self) -> Result<Response> {
        let page = html! {
            (DOCTYPE)
            title { "Not a member" }
            h1 { "Not a member" }
            p {
                a href="/" { "Back to the webring" }
            }
        };

        Ok(Response::from_html(String::from(page))?.with_status(404))
    }
}

fn find_member(members: &[Member], slug: &str) -> Result<usize, MemberNotFound> {
    members
        .iter()
        .position(|m| m.slug == slug)
        .ok_or(MemberNotFound)
}

async fn redirect_member(ctx: RouteContext<()>, offset: isize) -> Result<Response> {
    let slug = ctx.param("slug").expect("static route");
    let members = load_members(&ctx).await?;
    let index: isize = match find_member(&members, slug) {
        Ok(index) => index.try_into().expect("too many members"),
        Err(e) => return e.into_response(),
    };

    let len = members.len().try_into().expect("too many members");
    let destination: usize = (index + offset)
        .rem_euclid(len)
        .try_into()
        .expect("rem_euclid is always nonnegative");

    Response::redirect_with_status(members[destination].website_url()?, 302)
}
