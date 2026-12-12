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

## Render free web service

The app runs as one Render web service, serving the Vite build and API from Express. Existing Render services can keep their manual configuration:

- Build command: `npm ci && cd client && npm ci && npm run build`
- Start command: `npm start`
- Health check: `/api/health`
- Environment: `NODE_ENV=production`, `MONGO`, `JWT_SECRET`, and `VITE_FIREBASE_API_KEY`

The repo pins Node 24 in `.node-version`. If the existing Render service has a `NODE_VERSION` environment variable, set it to `24.24.0` because that setting takes precedence.

The `render.yaml` Blueprint provides the same setup for a **new** service. Using it with an existing manually configured service can create another service; update the existing service's settings instead. The Firebase API key must be present at **build time** because Vite embeds it into the client bundle. Keep `MONGO` and `JWT_SECRET` in Render environment settings, never in Git. Set the Render deployment branch to the branch you intend to publish after reviewing it.

Render free web services sleep when idle, so the first request after inactivity can take roughly a minute. Their filesystem is ephemeral; listing images are stored in Firebase Storage and listing data in MongoDB, so these persist across restarts. The app uses `process.env.PORT` and binds to `0.0.0.0`, as Render expects.

## Checks

```bash
npm run build
cd client && npm run lint
```
