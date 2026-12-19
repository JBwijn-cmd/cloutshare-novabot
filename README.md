# Cloutshare NovaBot

One operator manages multiple businesses in a dark WhatsApp console. Each business uses a unique Meta phone number ID under the same Meta app and authorized access token. The admin token grants access to every business. Never distribute it to tenants.

## Release from PowerShell

Use Node 24 with npm. Run npm ci, npm test and npm run build. Then run:

    ./Deploy.ps1 -Login -ConfigureSecrets

Select the correct Cloudflare account. The script creates or reuses novabot-db, applies schema.sql and deploys cloutshare-novabot. The local wrangler.production.json contains the real binding. Always use Deploy.ps1 for subsequent releases, omitting switches to retain existing authentication and secrets. The checked-in database ID is a local placeholder.

Use a password manager to generate independent random ADMIN_TOKEN and VERIFY_TOKEN values of at least 32 alphanumeric characters. Enter them at the hidden prompts along with a Gemini API key, Meta app secret and WhatsApp Cloud API access token authorized for the business numbers. Secrets go to Cloudflare through standard input. Never put credentials in source, URLs for the console, screenshots or issues.

1. Open the workers.dev URL and sign in with ADMIN_TOKEN. Add each business with replies paused. Use the phone number ID from Meta, not the display number.
2. In Meta configure the WhatsApp callback at the Worker URL plus /webhook using VERIFY_TOKEN. Subscribe the app to the WhatsApp business account and messages field.
3. Confirm permission to send customer content to Google. Enable replies and send a test text from an authorized test phone. Check both the device and the dashboard. Accepted means Meta returned a message ID. Delivery receipts are ignored.

## Operations

Use unbilled projects and check applicable provider terms and quotas before enabling real traffic. The Gemini free tier may use content for product improvement. Avoid sensitive data. Only inbound text triggers replies. The bot sends up to 2,500 characters per inbound turn and four prior exchanges to Gemini. D1 holds phone numbers and message text for approximately 30 days with daily cleanup. The console masks sender numbers but message content can identify people.

The shared cap is 100 processed texts per UTC day and eight per sender per business per minute. Excess, unsupported, paused and unknown-number events are ignored. These limits do not cap infrastructure charges. No automatic retries after a message is claimed. Check pending and failed entries for timeouts or provider errors. Pause a business by editing it. Keep provider credentials out of business instructions.

Tests use in-memory SQLite and mocked provider calls. To run locally use npm run dev with a separate ignored .dev.vars file containing disposable test credentials after running npx wrangler d1 execute DB --local --file schema.sql. Never connect local test data to production providers.
