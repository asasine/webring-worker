use worker::*;

#[event(fetch)]
async fn fetch(req: Request, env: Env, _ctx: Context) -> Result<Response> {
    let router = Router::new();
    router
        .get("/", |_req, _ctx| Response::ok(""))
        .get("/:slug/next", |_, ctx| redirect_member(&ctx, 1))
        .get("/:slug/prev", |_, ctx| redirect_member(&ctx, -1))
        .get("/:slug", |_, ctx| redirect_member(&ctx, 0))
        .run(req, env)
        .await
}

const MEMBERS: &[Member] = &[
    Member {
        slug: "foo",
        url: "https://foo.com",
    },
    Member {
        slug: "bar",
        url: "https://bar.com",
    },
];

struct Member {
    slug: &'static str,
    url: &'static str,
}

#[derive(Debug)]
struct MemberNotFound;
impl MemberNotFound {
    fn into_response(self) -> Result<Response> {
        Response::error("Not a member", 404)
    }
}

fn find_member(slug: &str) -> Result<usize, MemberNotFound> {
    MEMBERS
        .iter()
        .position(|m| m.slug == slug)
        .ok_or(MemberNotFound)
}

fn redirect_member(ctx: &RouteContext<()>, offset: isize) -> Result<Response> {
    let slug = ctx.param("slug").expect("static route");
    let index: isize = match find_member(slug) {
        Ok(index) => index.try_into().expect("too many members"),
        Err(e) => return e.into_response(),
    };

    let len = MEMBERS.len().try_into().expect("too many members");
    let destination: usize = (index + offset)
        .rem_euclid(len)
        .try_into()
        .expect("rem_euclid is always positive");

    let url = MEMBERS[destination].url;
    let url = Url::parse(url).expect("static URL");
    Response::redirect(url)
}
