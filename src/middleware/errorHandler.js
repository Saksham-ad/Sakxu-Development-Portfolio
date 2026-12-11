export function errorHandler(err, req, res, _next) {
  const status = err.status || err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  if (status >= 500) {
    console.error(`[Error] ${req.method} ${req.originalUrl}:`, err);
  }

  if (req.originalUrl.startsWith('/api/')) {
    return res.status(status).json({
      error: status >= 500 && process.env.NODE_ENV === 'production' ? 'Internal Server Error' : message,
    });
  }

  res.status(status).send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><title>Error ${status}</title>
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;background:#09090b;color:#fafafa}main{max-width:480px;padding:2rem;border:1px solid #27272a;border-radius:12px}a{color:#38bdf8}</style>
</head>
<body><main><h1>Error ${status}</h1><p>${message}</p><p><a href="/">Return Home</a></p></main></body>
</html>`);
}
