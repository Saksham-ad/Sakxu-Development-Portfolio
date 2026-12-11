/**
 * Cloudflare Pages Functions catch-all adapter.
 * Routes SSR and /api/* requests to your compatible Node.js + MongoDB backend (API_BACKEND_URL).
 */
export async function onRequest(context) {
  const { request, env } = context;
  const backendUrl = env.API_BACKEND_URL;
  if (!backendUrl) {
    return new Response('Missing API_BACKEND_URL environment variable in Cloudflare Pages.', { status: 503 });
  }
  const url = new URL(request.url);
  const target = new URL(url.pathname + url.search, backendUrl);
  return fetch(target.toString(), {
    method: request.method,
    headers: request.headers,
    body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
    redirect: 'manual',
  });
}
