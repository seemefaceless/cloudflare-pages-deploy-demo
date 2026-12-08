# cloudflare-pages-deploy-demo

[![CI and deploy](https://github.com/seemefaceless/cloudflare-pages-deploy-demo/actions/workflows/ci-deploy.yml/badge.svg)](https://github.com/seemefaceless/cloudflare-pages-deploy-demo/actions/workflows/ci-deploy.yml)

A **demo project** showing how a small static site goes from `git push` to a live **Cloudflare Pages** deployment, with automated checks, security headers, redirects, a custom 404 page and pull-request preview URLs.

The site itself is for **Saltgrass Studio, a made-up business**. There are no real clients, testimonials, prices or contact details anywhere in this repo.

![Screenshot of the demo site](docs/screenshot.png)

## What this shows

| Skill | Where to look |
|---|---|
| Static site build with zero dependencies | [`scripts/build.mjs`](scripts/build.mjs) |
| Automated checks: HTML basics, broken links and anchors, required files, redirect targets, security headers | [`scripts/check.mjs`](scripts/check.mjs) |
| Cloudflare Pages `_headers` (HSTS, CSP, nosniff, referrer policy, ...) | [`src/_headers`](src/_headers) |
| Cloudflare Pages `_redirects` and a custom `404.html` | [`src/_redirects`](src/_redirects), [`src/404.html`](src/404.html) |
| GitHub Actions: least-privilege permissions, SHA-pinned actions, concurrency, cleanly skipped deploy | [`.github/workflows/ci-deploy.yml`](.github/workflows/ci-deploy.yml) |
| Production deploys from `main` and preview deploys from pull requests | the `deploy` job |
| Custom domain + SSL + www redirect checklist | [`docs/custom-domain.md`](docs/custom-domain.md) |

## Architecture

```mermaid
flowchart LR
  dev[Push or pull request] --> ci[GitHub Actions: build job]
  ci -->|npm test: check src, build, check dist| ok{Checks pass?}
  ok -- no --> stop[Workflow fails, nothing is deployed]
  ok -- yes --> gate{Cloudflare credentials configured?}
  gate -- no --> skip[Deploy job skips cleanly with a notice]
  gate -- yes --> wr[wrangler pages deploy dist]
  wr -->|branch = main| prod[Production site]
  wr -->|any other branch| prev[Preview URL, commented on the PR]
  prod --> edge[Cloudflare edge: SSL, headers, redirects]
  prev --> edge
```

## Run it locally

Requires Node 20 or newer (the repo pins 22 in `.nvmrc`). There are no npm dependencies to install.

```bash
git clone https://github.com/seemefaceless/cloudflare-pages-deploy-demo.git
cd cloudflare-pages-deploy-demo

npm test            # check src/, build to dist/, check dist/
npm run preview     # serve dist/ at http://localhost:8788
```

Expected output of `npm test`:

```text
OK: 2 HTML files and config in src/ passed all checks
Built 8 files into dist/ (SITE_URL=https://saltgrass-demo.pages.dev, placeholders filled in 3 files)
OK: 2 HTML files and config in dist/ passed all checks
```

`SITE_URL` fills the canonical URL, Open Graph URL, sitemap and robots.txt. Override it when building for your own domain: `SITE_URL=https://example.com npm run build`.

## Deploying to your own Cloudflare account

The workflow deploys automatically once these exist. **Until they do, the deploy job is skipped and CI still passes**, so a fork or a fresh clone is never red because of missing credentials.

| Kind | Name | Value |
|---|---|---|
| Secret | `CLOUDFLARE_API_TOKEN` | An API token with **Account → Cloudflare Pages → Edit** permission only |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | Your account ID (Cloudflare dashboard → Workers & Pages → right-hand sidebar) |
| Variable | `CF_PAGES_PROJECT` | The Pages project name |
| Variable (optional) | `SITE_URL` | Your production URL, e.g. `https://example.com` |

One-time setup of the Pages project, with the production branch set to `main`:

```bash
npx wrangler@4 login
npx wrangler@4 pages project create my-saltgrass-demo --production-branch main
```

Then add the secrets and variables in **Settings → Secrets and variables → Actions** and push to `main`.

Notes:
- Pull requests from forks and Dependabot PRs never receive secrets, so they build and check but do not deploy. That is intended.
- Branch names reach the shell only through environment variables, never by string interpolation, so a hostile branch name cannot inject commands.
- Preview pages use the same `SITE_URL` as production for canonical links. Previews are also reachable on `*.pages.dev`; add Cloudflare Access if previews must stay private.

## Honest status

- Build, checks, the 404 page, headers and redirect files are **tested locally and in CI**.
- The deploy job is **written but has not run against a real Cloudflare account**, because this demo was built without Cloudflare credentials and nothing was signed up for or paid for. The gate step and the skip path are exercised by CI on every run.
- `_headers` and `_redirects` follow Cloudflare Pages' documented formats, but their effect on the edge has not been observed on a live deployment.

## Project layout

```text
.
├── .github/
│   ├── dependabot.yml        # keeps pinned actions current
│   └── workflows/ci-deploy.yml
├── docs/
│   ├── custom-domain.md      # custom domain, SSL and www redirect checklist
│   └── screenshot.png
├── scripts/
│   ├── build.mjs             # src/ -> dist/, fills %SITE_URL%
│   ├── check.mjs             # HTML, link, header and redirect checks
│   └── serve.mjs             # tiny local preview server
├── src/                      # the site: index.html, 404.html, styles.css, _headers, _redirects, ...
└── package.json
```

## License

MIT. See [LICENSE](LICENSE).
