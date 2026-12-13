# Pritam Estate

A real estate marketplace for browsing, saving, posting, and contacting owners about homes for sale or rent. React and Vite power the client; Express and MongoDB power the API. Images use Cloudinary, and Google sign-in uses Firebase Authentication. Guests can save homes in their browser. Signed-in users keep their shortlist in their account, and guest saves are imported when they sign in.

Owners can set a listing to available, pending, or sold/rented, upload an optional floor plan image, and manage buyer inquiries in My Account. Listings marked sold or rented are omitted from the normal search, though their detail pages remain available to people with the link. Each property page embeds an interactive map search for the owner-provided address and offers a link to Google Maps. This is an area search, not a verified property pin. Inquiries are stored in MongoDB, visible to the owner, and answered by email. No email delivery provider is required.

Listing owners choose USD, INR, GBP, or EUR when entering prices. Search requires a selected currency for price filters and price sorting so unrelated currencies are not compared directly. The current portfolio collection uses INR values; they are presentation content, not verified market prices.

The homepage highlights listings with fuller titles, addresses, descriptions, and real photos when available. This is a completeness ranking, not a verification of property facts.

The optional AI writing assistant drafts listing descriptions from owner-entered facts for review; it never publishes automatically. AI Home Match is visible from the main navigation and homepage. Signed-in visitors can describe their preferred home and receive up to six matches selected from the latest 40 active listings. The response contains only listings that exist in MongoDB; the model cannot create new properties. Greetings and vague requests receive search guidance without calling the model or using an allowance. Explicit rent/sale, bedroom, location, and maximum-budget requirements are checked against the returned listings. Both features share a default limit of 10 model requests per account per UTC day; set `AI_DAILY_LIMIT` on the Web Service to a value from 1 to 50 to change it. Failed provider requests are refunded, and Home Match shows the remaining allowance.

To enable AI, set `AI_PROVIDER` to `nvidia` or `anthropic`, set `AI_MODEL` to a model ID available to your account, and set **only** the matching server-side `NVIDIA_API_KEY` or `ANTHROPIC_API_KEY` in the Render Web Service environment. For NVIDIA's `nvidia/nemotron-3.5-lightning-30b-a3b`, the server disables reasoning to keep short answers usable. Do not put AI keys in the Static Site, `client/.env`, or a `VITE_*` variable. With no AI configuration, Home Match explains that it is unavailable and the writing assistant stays hidden. Set a spend limit with your provider as an additional cost safeguard.

## Local development

Use Node 24 (the version in `.node-version`). Copy `.env.example` to `.env` and `client/.env.example` to `client/.env`, then supply your MongoDB connection string, JWT secret, Cloudinary cloud name, API key and API secret, and Firebase web API key. Keep `.env` out of Git. The Firebase project in `client/src/firebase.js` and the API's Firebase Admin setup is currently `real-estate-ccd60`; update both if you use your own project. Add your local and Render domains to Firebase Authentication's authorized domains for Google sign-in.

```bash
npm ci
cd client && npm ci
# Return to the project root, then:
npm run dev
# In another terminal:
cd client && npm run dev
```

The API runs on port 3000 locally. Vite proxies `/api` to it.

## Render: existing two-service setup

One GitHub repository can feed both Render services. Keep your existing frontend **Static Site** and backend **Web Service**. Set both to the same deployment branch after you push and review it. Configure them in the Render Dashboard:

| Setting | Frontend Static Site | Backend Web Service |
| --- | --- | --- |
| Root Directory | `client` | Leave empty (repository root) |
| Build Command | `npm ci && npm run build` | `npm ci` |
| Publish Directory / Start Command | `dist` | `npm start` |
| Environment | `VITE_FIREBASE_API_KEY`, `NODE_VERSION=24.24.0` | `MONGO`, `JWT_SECRET`, `NODE_ENV=production`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| Health Check | — | `/api/health` |

The client uses relative `/api` requests and cookie-based sign-in. Add these **Rewrite** rules to the frontend Static Site in this order:

| Source | Destination |
| --- | --- |
| `/api/*` | `https://YOUR-BACKEND.onrender.com/api/*` |
| `/*` | `/index.html` |

Replace the backend hostname with your actual backend service URL. The first rule keeps API requests on the frontend origin; the second lets React Router load on direct visits to paths such as `/search` and `/profile`. Keep the API rewrite above the catch-all rule. After deploying, check `/api/health` on the frontend URL and test sign-in and a protected action such as opening your listings to confirm the authentication cookie passes through the rewrite. See [Render's rewrite documentation](https://render.com/docs/redirects-rewrites).

The Firebase API key must be available during the frontend build because Vite embeds it into the bundle. Add the frontend domain to Firebase Authentication's authorized domains for Google sign-in. Keep `MONGO` and `JWT_SECRET` only in the backend service's environment settings. The repo's `.node-version` pins the backend to Node 24; an existing `NODE_VERSION` setting overrides that file, so set it to `24.24.0` if present.

## Render: combined service already at real-estate-k1p8.onrender.com

The existing `https://real-estate-k1p8.onrender.com` serves the React app and `/api` from Express. Use that **existing Web Service** for the public URL:

| Setting | Value |
| --- | --- |
| Root Directory | Leave empty (repository root) |
| Build Command | `npm run build` (the script installs the root and client dependencies, then builds the client) |
| Start Command | `npm start` |
| Health Check | `/api/health` |
| Environment | `MONGO`, `JWT_SECRET`, `NODE_ENV=production`, `VITE_FIREBASE_API_KEY`, `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |

The separate Static Site can remain untouched while you verify the updated Web Service. This approach uses one public URL and needs no frontend rewrite rules. The `render.yaml` file describes this setup for a **new** service; do not create a Blueprint from it for an existing service, because that could create an extra service.

Render free web services sleep when idle, so API requests after inactivity can take roughly a minute. New listing and profile images are stored in Cloudinary, not on Render's temporary filesystem, and listing data remains in MongoDB. The `/api/health` endpoint reports an unavailable database instead of showing a healthy deploy when MongoDB is disconnected.

## Images

New listing and profile images upload to the `real-estate` folder in Cloudinary. Firebase remains in use only for Google sign-in. The current portfolio collection uses generated representative imagery; it does not depict actual properties. An owner can replace an image through the listing's Edit page.

The source illustrations are in `assets/representative/`; their Cloudinary URLs are in `assets/representative/cloudinary.json`. `npm run replace:broken-images` uploads any missing illustrations and replaces listings that still contain only Firebase Storage URLs. Before changing any listing, it saves its previous URLs under the Git ignored `.local/` directory. The script is safe to rerun; it skips listings already using Cloudinary.

Cloudinary's API secret belongs only in the server environment and local `.env`, never in `client/.env` or a `VITE_*` variable.

## Portfolio property collection

The 15 portfolio homes in `assets/portfolio/listings.json` use generated representative images in `assets/portfolio/`. Their live images are stored in Cloudinary's `real-estate` folder; the URL map is `assets/portfolio/cloudinary.json`. The site presents them using the normal listing flow, including prices, address maps, saved homes, and inquiries. A site-wide footer note makes clear that the property content is representative.

To preview the update of those 15 records, use `npm run portfolio:activate -- --account EMAIL`. Add `--apply` to update them. The script matches the known names, account, prices, and Cloudinary images, backs up the previous records in the Git ignored `.local/` folder, and replaces their descriptions while removing the old demo flag. It is safe to rerun after completion.

## Checks

GitHub Actions runs the production build, frontend lint, and server syntax checks for pull requests and commits to `main`. It needs no production secrets. After merging, set the existing Render service's **Settings → Auto-Deploy** to **After CI Checks Pass** so Render deploys only a passing commit. Render's Git connection handles deployment; a separate deploy key or GitHub deployment action is unnecessary. Keep Render's health check at `/api/health`.

```bash
npm run build
cd client && npm run lint
```
