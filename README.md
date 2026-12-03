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
- `/suits` suits list with search and category filter
- `/suits/[id]` edit name, category, fabric, description, price, discounted price, sizes, colors, images, stock, featured; delete
- `/suits/new` add a suit

## Notes
- Stack: Next.js, React, Tailwind, shadcn/ui (Base UI), Mongoose, jose (JWT cookie), bcryptjs, recharts.
- Images: uploaded to **Cloudinary** (`src/app/api/upload/route.ts`) using `CLOUDINARY_URL` from `.env.local`; the returned `https://res.cloudinary.com/...` URL is added to the suit's `images` (first image = cover, copied to `image` for the website). Press **Save changes** after uploading. You can also paste any image URL.
- Models (`Suit`, `Admin`) match the main site's `Suit` collection. Keep the two `Suit` schemas in sync.
