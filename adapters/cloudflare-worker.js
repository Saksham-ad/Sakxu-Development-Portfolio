/**
 * Cloudflare Workers Adapter
 * Proxies requests to your external Node.js/MongoDB API backend (API_BACKEND_URL)
 * or serves cached edge responses when deployed on Cloudflare Workers.
 */
export default {
  async fetch(request, env) {
    const backendUrl = env.API_BACKEND_URL;
    if (!backendUrl) {
      return new Response(
        JSON.stringify({
          error: 'API_BACKEND_URL is not configured. Point this Worker to your Node.js + MongoDB backend (Render/Railway/VPS).',
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const url = new URL(request.url);
    const targetUrl = new URL(url.pathname + url.search, backendUrl);
    const headers = new Headers(request.headers);
    headers.set('x-forwarded-host', url.host);
    headers.set('x-forwarded-proto', url.protocol.replace(':', ''));

    return fetch(targetUrl.toString(), {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method) ? undefined : request.body,
      redirect: 'manual',
    });
  },
};
