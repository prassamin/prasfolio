# PRASfolio

My personal portfolio and CMS built with Next.js 16, Prisma, PostgreSQL, and Fumadocs MDX.

![PRASfolio Preview](public/thumbnail.png)

## What's in it

- **Portfolio:** Home, About, Projects, Blogs, and a printable `/resume` pulled from the database and MDX files.
- **Admin (`/admin`):** MDX editor with drafts & preview, experience/education/testimonials CRUD, Cloudinary storage browser, URL shortener (`/go/[code]`), social links with drag-and-drop ordering, and scoped MCP tokens (`/mcp`).
- **Encrypted Dropbox (`/dropbox`):** Client-side E2EE file, link, and note drops and burn-after-read share links (`/share/[id]`).
- **SEO & LLM endpoints:** `/sitemap.xml`, `/robots.txt`, JSON-LD schemas, `/llms.txt`, and raw Markdown at `/blogs/<slug>.md` and `/projects/<slug>.md`.

## Stack

- Next.js 16 (App Router, Turbopack), React 19, TypeScript
- Tailwind CSS v4, HeroUI v3
- PostgreSQL + Prisma 7
- Fumadocs MDX, Cloudinary, Bun

## Setup

### Requirements

- [Bun](https://bun.sh/)
- PostgreSQL
- [Cloudinary](https://cloudinary.com/) account
- GitHub OAuth app + a Personal Access Token

### 1. Install

```bash
git clone https://github.com/PRASSamin/prasfolio.git
cd prasfolio
bun install
cp .env.example .env
```

### 2. Environment variables

| Variable | Required | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Yes | Postgres connection URL |
| `NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME` | Yes | Cloudinary cloud name |
| `NEXT_PRIVATE_CLOUDINARY_API_KEY` | Yes | Cloudinary API key |
| `NEXT_PRIVATE_CLOUDINARY_API_SECRET` | Yes | Cloudinary API secret |
| `NEXT_PUBLIC_CLOUDINARY_PRESET` | Yes | Cloudinary upload preset |
| `NEXT_GITHUB_API_KEY` | Yes | GitHub PAT for the site owner account |
| `NEXT_GITHUB_AUTH_CLIENT_ID` | Yes | GitHub OAuth client ID |
| `NEXT_GITHUB_AUTH_CLIENT_SECRET` | Yes | GitHub OAuth client secret |
| `NEXT_AUTH_PRIVATE_KEY` | Yes | RS256 private key (PEM) for admin JWTs |
| `NEXT_AUTH_PUBLIC_KEY` | Yes | Matching RS256 public key (PEM) |
| `POLAR_ACCESS_TOKEN` | No | Enables `/donate` |
| `POLAR_WEBHOOK_SECRET` | No | Polar webhook secret |
| `NEXT_PUBLIC_POLAR_DONATION_PRODUCT_ID` | No | One-time donation product ID |
| `NEXT_PUBLIC_POLAR_DONATION_SUBSCRIPTION_PRODUCT_ID` | No | Monthly donation product ID |

Generate the RSA key pair for admin auth:

```bash
openssl genrsa -out private.pem 2048
openssl rsa -in private.pem -pubout -out public.pem
```

Set your GitHub OAuth callback URL to `http://localhost:3000/sign-in` (and `https://yourdomain.com/sign-in` in prod). Only the GitHub account that owns `NEXT_GITHUB_API_KEY` can sign in to `/admin`.

### 3. Migrate & run

```bash
bun x prisma migrate deploy
bun dev
```

On first boot, `src/instrumentation.ts` seeds your GitHub link into `social_links` if the table is empty.

## Customizing

Most of the portfolio adapts automatically to your GitHub profile via `NEXT_GITHUB_API_KEY` (name, avatar, bio, and admin auth), so you only need minimal setup to make it fully yours:

- Site name, metadata, and canonical URL: `src/config/index.ts`
- Branding assets (logo, signature, favicons, manifest): `public/logo.svg`, `public/pras.svg`, `public/assets/signature.svg`, and `public/favicons/site.webmanifest`
- Fallback name strings (if GitHub API is unreachable): search for `PRAS Samin` across `src/`
- Blogs & projects: `content/blogs/*.mdx` and `content/projects/*.mdx` (or via `/admin`)
- Experience, education, testimonials, and social links: `/admin`

## Scripts

```bash
bun dev        # prisma generate + content meta + next dev
bun run build  # prisma generate + content meta + next build
bun start      # production server
bun run lint   # eslint + tsc --noEmit
bun test       # bun test
```

## License

[MIT](LICENSE)