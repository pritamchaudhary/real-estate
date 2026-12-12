# Pritam Estate

A real estate marketplace for browsing, posting, and contacting owners about homes for sale or rent. React and Vite power the client; Express and MongoDB power the API. Images use Firebase Storage, and Google sign-in uses Firebase Authentication.

## Local development

Use Node 24 (the version in `.node-version`). Copy `.env.example` to `.env` and `client/.env.example` to `client/.env`, then supply your MongoDB connection string, JWT secret, and Firebase web API key. The Firebase project in `client/src/firebase.js` and the API's Firebase Admin setup is currently `real-estate-ccd60`; update both if you use your own project. Add your local and Render domains to Firebase Authentication's authorized domains for Google sign-in.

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
| Environment | `VITE_FIREBASE_API_KEY`, `NODE_VERSION=24.24.0` | `MONGO`, `JWT_SECRET`, `NODE_ENV=production` |
| Health Check | — | `/api/health` |

The client uses relative `/api` requests and cookie-based sign-in. Add these **Rewrite** rules to the frontend Static Site in this order:

| Source | Destination |
| --- | --- |
| `/api/*` | `https://YOUR-BACKEND.onrender.com/api/*` |
| `/*` | `/index.html` |

Replace the backend hostname with your actual backend service URL. The first rule keeps API requests on the frontend origin; the second lets React Router load on direct visits to paths such as `/search` and `/profile`. Keep the API rewrite above the catch-all rule. After deploying, check `/api/health` on the frontend URL and test sign-in and a protected action such as opening your listings to confirm the authentication cookie passes through the rewrite. See [Render's rewrite documentation](https://render.com/docs/redirects-rewrites).

The Firebase API key must be available during the frontend build because Vite embeds it into the bundle. Add the frontend domain to Firebase Authentication's authorized domains for Google sign-in. Keep `MONGO` and `JWT_SECRET` only in the backend service's environment settings. The repo's `.node-version` pins the backend to Node 24; an existing `NODE_VERSION` setting overrides that file, so set it to `24.24.0` if present.

## Render: combined service already at real-estate-k1p8.onrender.com

The existing `https://real-estate-k1p8.onrender.com` serves both the older frontend HTML and `/api` from Express. If this is the public URL you want to keep, update that **existing Web Service** instead of creating a new one:

| Setting | Value |
| --- | --- |
| Root Directory | Leave empty (repository root) |
| Build Command | `npm run build` (the script installs the root and client dependencies, then builds the client) |
| Start Command | `npm start` |
| Health Check | `/api/health` |
| Environment | `MONGO`, `JWT_SECRET`, `NODE_ENV=production`, `VITE_FIREBASE_API_KEY` |

The separate Static Site can remain untouched while you verify the updated Web Service. This approach uses one public URL and needs no frontend rewrite rules. The `render.yaml` file describes this setup for a **new** service; do not create a Blueprint from it for an existing service, because that could create an extra service.

Render free web services sleep when idle, so API requests after inactivity can take roughly a minute. The static frontend remains available while the API wakes. Listing images live in Firebase Storage and data in MongoDB, so they persist across backend restarts.

## Checks

```bash
npm run build
cd client && npm run lint
```
