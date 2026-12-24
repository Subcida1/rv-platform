# originrv-site: Cloudflare storage for the pages

Plan and history: `ideas/49-cloudflare-move` in the mcp-bridge repo. Nothing here is live.

Test on this computer, from the repo root (a page's address, redirects and cache times; Cloudflare's
own redirect rules do not run locally, so `.html` and old town addresses differ):

    python3 scripts/stage-site.py ../originrv-site-stage
    npx wrangler dev -c _edge/site/wrangler.jsonc --port 8788
    python3 scripts/compare-hosting.py snap http://127.0.0.1:8788 ../originrv-site-stage local.json
    python3 scripts/compare-hosting.py snap https://originrv.com ../originrv-site-stage live.json
    python3 scripts/compare-hosting.py diff live.json local.json

For byte-for-byte CSS and JS, run the comment-stripping step from `.github/workflows/pages.yml`
on the staged folder first.

Cloudflare keeps scripts, styles and images for up to 4 hours after a publish, so a picture of the
live site can show old files. Take pictures at least 4 hours after the last publish.

Differences from GitHub that are expected and accepted: map outlines (`assets/geo/*.json`) and
`site.webmanifest` lose the `charset=utf-8` label (both are UTF-8 by definition).
