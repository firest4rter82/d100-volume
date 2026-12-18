# CLAUDE.md: guide for AI coding assistants

You are helping an agency set up and customize this Dream 100 (D100) gift platform for **their own** agency and Cloudflare account. Read [README.md](README.md) for the full overview, pipeline, architecture and deployment steps.

## Hand this to Claude (starter prompt)

> You are setting up the D100 template in this repository for my agency. Read README.md and CLAUDE.md fully. Then:
> 1. Find every placeholder (\`YOUR_AGENCY_NAME\`, \`YOUR_FOUNDER_NAME\`, \`YOUR_FOUNDER_FIRST_NAME\`, \`yourdomain.com\`, \`founder@yourdomain.com\`, \`https://cal.com/your-handle/audit\`, \`YOUR_D1_DATABASE_ID\`, \`YOUR_KV_NAMESPACE_ID\`, \`YOUR_CLOUDFLARE_ACCOUNT_ID\`) and list them for me.
> 2. Ask me for my agency name, founder name, reply email, booking link, domain, and logo/headshot files.
> 3. Replace the placeholders and assets, keep the code valid, then run \`npm install\`, \`node scripts/build.mjs\` and \`npm test\`.
> 4. Walk me through creating the D1 database, KV namespace and secrets, then deploy with \`npx wrangler deploy\` only after I confirm.
> Never commit secrets. Never print secret values.

## Rules when changing this system
- Make improvements general for every brand, never one-off patches for a single brand.
- A Generate run must build complete deliverables: every pop-up step, welcome email, campaign and the gift page.
- Keep the image rules: Muse-only heroes, 6 hero scenes per gift reused by campaigns (never back to back), founder letters use the uploaded founder photo, pop-up corners are an AI render of the real product.
- Run \`node scripts/build.mjs && npm test\` before deploying.
- Secrets are set with \`npx wrangler secret put\`, never written into files that are committed.

## Where things live
- Router and API: \`src/index.js\`
- Agency identity and offer defaults: \`src/sender.js\`, sales copy: \`src/copy.json\`
- Scraping: \`src/scrape.js\`, \`src/scrape-page.js\`, \`src/browser.js\`
- Generate orchestration: \`src/pipeline.js\`, \`src/pipeline-v6.js\`, \`src/task-retry.js\`
- Design library: \`src/design/library/\` (scenes and corners in \`scene-kit.js\`, pop-ups in \`render-popups.js\`, sections in \`sections*.js\`, QA in \`selfqa.js\`)
- Gift page: \`src/render.js\`, \`templates/page.njk\`
- Worker config: \`wrangler.jsonc\`; local vars: \`.dev.vars.example\` -> copy to \`.dev.vars\`
- Required secrets and bindings: see \`.env.example\`

## Customization checklist
1. \`src/sender.js\`: name, first_name, company, email, calendly_url, calendly_title.
2. \`static/agency-logo.webp\`, \`static/agency-logo.png\`, \`static/agency-lockup.webp\`, \`static/agency-icon.png\`, \`static/founder.jpg\`.
3. \`src/copy.json\` and \`DEFAULTS\` in \`src/sender.js\`.
4. \`wrangler.jsonc\`: name, D1 id, KV id, routes and vars for your domain.
5. \`src/free-design/core.js\`: booking link and optional video for the free-design reply page.
6. Search for remaining \`YOUR_\` / \`yourdomain\` strings.
