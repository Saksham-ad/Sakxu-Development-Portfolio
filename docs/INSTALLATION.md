# Installation & Deployment Guide

## 1. Prerequisites
- **Node.js 20+**
- **MongoDB 6+** or a free **MongoDB Atlas** M0 cluster
- Optional: **Redis** (falls back to built-in in-memory LRU cache automatically)

## 2. Local / Linux VPS
1. Clone the repository and run `npm install`.
2. Copy `.env.example` to `.env` and set `SESSION_SECRET`, `CSRF_SECRET`, and `SETUP_SECRET`.
3. Start with `npm start` (or `deploy/systemd/sakxu-portfolio.service` + `deploy/nginx.conf`).
4. Visit `http://localhost:3000/setup` to complete installation.

## 3. Docker & Docker Compose
```bash
cd deploy
docker compose up -d --build
```

## 4. Vercel (Serverless)
1. Push to GitHub and import into Vercel (uses `vercel.json` and `adapters/vercel.js`).
2. Set `MONGODB_URI`, `SESSION_SECRET`, `CSRF_SECRET`, `SETUP_SECRET`, and `STORAGE_PROVIDER=gridfs` (or `cloudinary`/`r2`/`s3`) in Vercel Environment Variables.
3. Visit `https://your-app.vercel.app/setup`.

## 5. Render & Railway
- **Render**: Use `deploy/render.yaml` Blueprint.
- **Railway**: Uses `deploy/railway.json` Nixpacks config.

## 6. Cloudflare Workers & Pages
Cloudflare Workers do not natively open raw TCP connections to MongoDB. Deploy your Node.js/MongoDB backend to Render/Railway/VPS, then set `API_BACKEND_URL` in `wrangler.toml` or Cloudflare Pages environment variables to proxy via `adapters/cloudflare-worker.js` or `adapters/cloudflare-pages-functions/[[path]].js`.
