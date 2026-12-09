# Silai Studio Admin (separate app)

Standalone admin dashboard for the Silai Studio website. It is a **separate project** from the main site and only shares the same MongoDB database, so suits you edit here appear on the website.

## Run
```
npm install
npm run dev      # http://localhost:3001
```
The main website runs separately (default http://localhost:3000). Both must use the same `MONGODB_URI`.

## Cloudinary
Put your value in `.env.local`: `CLOUDINARY_URL=cloudinary://API_KEY:API_SECRET@CLOUD_NAME` (Cloudinary dashboard → API Keys → API environment variable). Restart `npm run dev` after changing it.

## Login
Email + password only at `/login`. Admins stored in MongoDB are checked first, then the temporary starter login from `.env.local` (`ADMIN_EMAIL` / `ADMIN_PASSWORD`).
Create a real admin: `node --env-file=.env.local scripts/create-admin.mjs "Name" you@example.com "strong-password"`, then delete `ADMIN_EMAIL` and `ADMIN_PASSWORD`.

## Pages
- `/` Analytics (dummy data in `src/features/analytics/data.ts`)
- `/requests` purchase requests from the website: Pending / Approved / Rejected. **Approve** WhatsApps the customer (price can be adjusted first); **Reject** sends nothing. A banner on every page and a badge in the sidebar show how many are waiting.
- `/suits` suits list with search and category filter
- `/suits/[id]` edit name, category, fabric, description, price, discounted price, sizes, colors, images, stock, featured; delete
- `/suits/new` add a suit

## Notes
- Stack: Next.js, React, Tailwind, shadcn/ui (Base UI), Mongoose, jose (JWT cookie), bcryptjs, recharts.
- Images: uploaded to **Cloudinary** (`src/app/api/upload/route.ts`) using `CLOUDINARY_URL` from `.env.local`; the returned `https://res.cloudinary.com/...` URL is added to the suit's `images` (first image = cover, copied to `image` for the website). Press **Save changes** after uploading. You can also paste any image URL.
- Models (`Suit`, `Admin`) match the main site's `Suit` collection. Keep the two `Suit` schemas in sync.

## WhatsApp (Meta Cloud API)
Set in `.env.local`: `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_VERIFY_TOKEN` (and `WHATSAPP_APP_SECRET` for production). Restart after changing.

- **Approval message** – `src/lib/whatsapp.ts` posts to `https://graph.facebook.com/<WHATSAPP_API_VERSION>/<WHATSAPP_PHONE_NUMBER_ID>/messages` to `91` + the customer's 10-digit number. If it fails, the request is still approved and shows **WhatsApp failed** with the reason and a **Resend** button.
- **24-hour rule** – a plain text message is only delivered if the customer messaged your WhatsApp number within the last 24 hours. For everyone else create a *utility* message template in Meta (e.g. `request_approved`, body: `Namaste {{1}}! Your request for {{2}} at Silai Studio is approved. Price: {{3}}. We will call you shortly.`), wait for approval, then set `WHATSAPP_TEMPLATE_NAME=request_approved`.
- **Test mode** – while the app is unpublished, Meta only delivers to numbers added under API Setup → *To*.
- **Token** – the token on the API Setup page expires in ~24h. For production create a System User in Business Settings and use its permanent token.

## Webhook
`GET/POST /api/webhook/whatsapp` (public, no login). It answers Meta's verification and replies to every incoming customer message with one generic auto-reply (text in `AUTO_REPLY_TEXT`, or `WHATSAPP_AUTO_REPLY`). Incoming messages are stored in the `inboundmessages` collection and de-duplicated.

1. Deploy the admin app on a public HTTPS URL (locally: `ngrok http 3001`).
2. Meta → WhatsApp → Configuration → **Callback URL** `https://<your-domain>/api/webhook/whatsapp`, **Verify token** = `WHATSAPP_VERIFY_TOKEN` → *Verify and save*.
3. Under *Webhook fields* subscribe to **messages**.

## AI replies (Gemini)
Set in `.env.local`: `GEMINI_API_KEY`, `GEMINI_CHAT_MODEL`, `GEMINI_VISION_MODEL` (restart after changing).

- Every incoming WhatsApp **text** is answered by Gemini (`src/lib/gemini.ts`, `src/lib/ai-chat.ts`); **photos** go to the vision model. Each customer has a conversation in the `conversations` collection (last 20 messages are sent as context).
- The prompt is in `SYSTEM_PROMPT` (`src/lib/ai-chat.ts`). For now it answers anything; later change the `SCOPE` block to website/database topics only. The prompt already forbids mentioning MRP – only the main price is quoted. When you add database context, pass `price` only, never `mrp`.
- **No timeout.** The webhook answers Meta immediately and the AI reply is produced in the background (`after()` + a per-customer queue, so one customer's messages are answered in order). A slow Gemini answer is simply waited for; temporary errors (429/5xx/network/empty answer) are retried up to 6 times with growing pauses. On Vercel-like hosts the background work is limited by `maxDuration` in the webhook route (set to 300 s).
- If `GEMINI_API_KEY` is empty, the old generic auto-reply is sent. If Gemini fails for good (wrong key/model name), the customer gets a short "please send again" message and the reason is logged as `AI reply failed:`.
