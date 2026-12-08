# Chat demo Worker

The AI side of `/demo/chat.html`. The page posts `{business, messages}` and gets back `{reply, book}`.
The API key lives only here, as a Cloudflare secret, never in the page.

Without this Worker the chat still works in scripted mode (keyword answers from the FAQ files).

## Set up (once)

```bash
cd worker/chat
npm install
npx wrangler login                          # opens a browser to sign in to Cloudflare
npx wrangler secret put ANTHROPIC_API_KEY   # paste the key when it asks; it is never stored in the repo
npx wrangler deploy                         # prints the Worker URL, e.g. https://pocketstaffs-chat.<you>.workers.dev
```

Then paste that URL into `demo/chat.html`:

```js
const CHAT_ENDPOINT = 'https://pocketstaffs-chat.<you>.workers.dev';
```

Commit, push and deploy the site.

## Settings (`wrangler.toml`)

- `SITE_URL`: where the FAQ files are read from (`/demo/*-faq.json`).
- `ALLOWED_ORIGINS`: sites allowed to call the Worker.
- `MODEL`: the Claude model to use.

To change what the bot knows, edit the FAQ JSON files in `/demo/`. The Worker picks up changes within 5 minutes.
