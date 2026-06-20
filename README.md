# GitHub Build Dashboard

A Next.js app with Tailwind CSS that shows GitHub Actions build metrics for a repository.

## Setup

1. Copy `.env.example` to `.env.local`.
2. Fill in:
   - `GITHUB_OWNER`
   - `GITHUB_REPO`
   - `GITHUB_TOKEN` (recommended for private repos and higher rate limits)

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Build for production

```bash
npm run build
npm run start
```

## What it shows

- Build success rate
- Average build duration
- Failed builds
- Automated test pass rate

The dashboard reads recent completed GitHub Actions runs and jobs from the GitHub API.
