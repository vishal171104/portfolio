# Ask my genome — chat worker

A small Cloudflare Worker behind the portfolio terminal's `ask` command (also
opened by the **Ask** button in the top bar). It sends the visitor's question
to Claude together with the facts from `../src/data/profile.ts`, so answers
only ever come from what the site itself says.

Until this worker is deployed and its URL is set (step 6), `ask` still works:
it answers offline by matching the question against the same portfolio data.

## What it does to keep a public endpoint safe

- Answers only from the portfolio facts; declines unrelated questions and
  attempts to change its instructions
- Only accepts requests from the origins in `wrangler.toml` → `ALLOWED_ORIGINS`
- 5 questions per minute per visitor IP (`[[ratelimits]]` in `wrangler.toml`)
- Questions capped at 300 characters, answers kept short (`max_tokens: 2000`,
  prompt asks for under 90 words)
- Model: Claude Opus 5.5 (`claude-opus-5-5`) at low effort, with server-side
  refusal fallback enabled. Roughly 1–2 cents per question. To use a cheaper
  model, change `MODEL` in `src/index.ts`.

## Setup (about 10 minutes)

1. **API key.** In the Claude Console (console.anthropic.com), create an API
   key. Also set a **monthly spend limit** on its workspace (Console → Limits):
   that is the real cost ceiling, whatever happens to the endpoint.
2. **Cloudflare account.** A free account is enough.
3. Install and log in:

   ```bash
   cd chat-worker
   npm install
   npx wrangler login
   ```

4. Store the key as a secret (it is never written to a file):

   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   ```

5. Deploy:

   ```bash
   npm run deploy
   ```

   Wrangler prints the worker's URL, e.g.
   `https://genome-chat.<your-subdomain>.workers.dev`.

6. Point the site at it. In the portfolio root, create `.env.production`:

   ```
   VITE_GENOME_CHAT_URL=https://genome-chat.<your-subdomain>.workers.dev
   ```

   Then rebuild and redeploy the site (`./deploy.sh`). The URL is not a
   secret, so this file can be committed.

## Local testing

```bash
cd chat-worker
echo "ANTHROPIC_API_KEY=sk-ant-..." > .dev.vars   # git-ignored
npm run dev                                       # http://localhost:8787
```

Then run the site with `VITE_GENOME_CHAT_URL=http://localhost:8787 npm run dev`
from the portfolio root.

If the site's address changes (e.g. a custom domain), add it to
`ALLOWED_ORIGINS` in `wrangler.toml` and redeploy the worker.
