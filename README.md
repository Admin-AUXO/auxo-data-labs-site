# AUXO Data Labs — Website

Marketing site for AUXO Data Labs, an end-to-end data and AI service platform for startups (seed to Series B), growing companies (50–500 people) and large organisations in the UAE, the US and Europe. Built with Astro, deployed to Netlify.

## Stack

- **Astro 7** — static output, prerendered pages, view transitions (`ClientRouter`)
- **TypeScript**
- **Tailwind CSS v4** — CSS-first; design tokens in `src/styles/tokens.css`
- **Pagefind** — client-side search (lazy-loaded)
- **GTM / GA4** — loaded deferred (first interaction or 2.5s after load); Consent Mode v2 inline
- **Playwright** — smoke, accessibility and analytics tests; **Vitest** — AUXO Score, lead and payment unit tests

## Getting started

Node 22.23.4+.

```bash
npm install
npm run dev      # http://localhost:4340
```

## Scripts

| Command | Does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run preview` | Preview the build locally |
| `npm run type-check` | `astro sync` + `tsc --noEmit` |
| `npm run lint` | type-check + CSS + JS lint |
| `npm run validate` | lint + build |
| `npm run test` | Playwright tests |
| `npm run test:unit` | Vitest unit tests (AUXO Score, leads, payments) |
| `npm run icons` | Regenerate favicon/PWA icons from `public/favicon.svg` |
| `npm run wallet` | Build business-card Wallet passes ([`docs/business-card/wallet.md`](docs/business-card/wallet.md)) |

## Structure

```
src/
  pages/        Routes (also generates manifest.json, sw.js, llms-full.txt, OG images)
  layouts/      Page shells
  components/   UI (incl. Specimen example tables, Receipt), layout, sections, forms, auxo-score, blog
  data/         Page content (edit copy here)
  lib/          AUXO Score logic, blog and structured-data helpers
  config/       env.ts (GTM container ID)
  scripts/      Browser behaviour, analytics
  styles/       Tokens + layered CSS (main.css); page CSS in styles/pages/
  content/      Blog posts (MDX)
public/         Static files: fonts, icons, vCards, robots/llms/ai/humans txt
scripts/        Icon and Wallet pass generators
tests/          Playwright specs; Vitest in tests/auxo-score/, tests/lead/ and tests/pay/
docs/           AUXO Score, lead pipeline, business card (Wallet notes, /v QR print files), colour palette
```

## Editing content

Page copy lives in `src/data/*.ts` (home, how-it-works, pricing, marketplace, about, blog, contact, legal, navigation, footer, footnotes, not-found, card-links, site). Pages in `src/pages/*.astro` render that data. AUXO Score questions are in `src/lib/auxo-score/cards.ts` and its screen copy in `src/components/auxo-score/copy.ts`. Blog posts are MDX in `src/content/blog/`.

## Design

Dark theme with AUXO green (lime) as the accent and as the one coloured ground; no light sections. `src/styles/tokens.css` is the source of truth for colour and type; `docs/design/color-palette.html` is a visual reference of those tokens (open it locally). For the full brand reference (logos, voice, usage), see `brand/` in the `auxo-marketing` repo.

Fonts are self-hosted `woff2` in `public/fonts/`:

| Role | Font |
|---|---|
| Headings | AUXO Display (`AUXODisplay-Variable.woff2`): Mona Sans, OFL, instanced at width 112 and renamed per its Reserved Font Name. Licence in `AUXODisplay-OFL.txt`. Weights 800/700 via `--font-weight-display-strong` / `--font-weight-display`. |
| Body | Plus Jakarta Sans |
| Mono | JetBrains Mono |
| Logo | Montserrat AUXO |

## Deployment

Netlify (`auxo-data-labs.netlify.app`, custom domain `auxodata.com`). Every route prerenders. Leads, emails, the places-left count and Stripe deposits run on Netlify functions in `netlify/` (see [`docs/lead-pipeline.md`](docs/lead-pipeline.md)). Every push to `main` also rebuilds the review copy at https://staging.auxodata.com (`.github/workflows/staging.yml`). Pushing to `main` on `origin` (`Admin-AUXO/auxo-data-labs-site`) auto-deploys; build settings, redirects and security headers live in `netlify.toml`. GitHub Actions (`.github/workflows/ci.yml`) only checks: `npm run validate` and `npm run test:unit` on pushes to `main` and on PRs.

Env vars (set in Netlify, not committed; `.env.local` for local work):

| Var | Used by |
|---|---|
| `GOOGLE_SERVICE_ACCOUNT`, `PIPELINE_SHEET_ID`, `SEQUENZY_API_KEY`, `SEQUENZY_FROM` | Netlify functions only (`/api/lead`, daily follow-ups). See `docs/lead-pipeline.md` |
| `GOOGLE_IMPERSONATE`, `SEQUENZY_REPLY_TO` | Optional overrides for the same functions (`netlify/lib/services.mts`) |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Deposit payments. See `docs/lead-pipeline.md` |
| `SENTRY_DSN` | Function error reports (`netlify/lib/report.mts`) |
| `PUBLIC_GTM_CONTAINER_ID` | Optional; `src/config/env.ts` defaults to `GTM-5TKFHDH5` |

## Analytics

GTM `GTM-5TKFHDH5` feeds GA4 `G-WBMKHRWS7Z`. Events are pushed to `dataLayer` with `track()` from `src/scripts/analytics/track.ts`, which also sends the automatic ones (page_view on every `astro:page-load`, cta_click, navigation_click, outbound click, file_download, scroll, engagement_milestone, rage_click, exception, search). Other sources:

- `src/scripts/forms/contact.ts` (the `/apply/` form) — form_start, form_abandonment, application_submit, generate_lead
- `src/components/auxo-score/controller.ts` via `src/lib/auxo-score/analytics.ts` — consent-gated `score_*`; GTM maps score_start / score_complete to GA4 `assessment_start` / `assessment_complete`
- `src/scripts/marketplace.ts` — marketplace_details, stack_add, stack_remove
- `src/pages/hello.astro` — card_founder_select, card_link_click
- `src/pages/404.astro` — page_not_found; `src/scripts/analytics/webVitals.ts` — web_vitals

A new event reaches GA4 only after a matching trigger and tag are published in GTM.

- **Live host only:** Tag Manager loads on `auxodata.com` and `www.auxodata.com`. Local, staging and Netlify preview visits send nothing.
- **Payment pages:** the query string is removed from every `/pay/` address sent to analytics. A new page with an ID in its address must be added to `PRIVATE_QUERY` in `src/config/analytics.ts`.
- **Not a call to action:** add `data-no-cta` to a `.btn` that should not count as `cta_click`, as the cookie buttons do.

`tests/analytics.spec.ts` checks all three.

## AUXO Score

The `/auxo-score/` test is documented in [`docs/auxo-score/README.md`](docs/auxo-score/README.md). `/self-check/` 301s to it.
