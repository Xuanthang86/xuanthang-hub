import { handleApi, type Env as ApiEnv } from './functions/api/[[path]]';

interface WorkerEnv extends ApiEnv {
  ASSETS: Fetcher;
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
};

function withSecurityHeaders(response: Response, extra: Record<string, string> = {}): Response {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
    if (!headers.has(key)) headers.set(key, value);
  }
  for (const [key, value] of Object.entries(extra)) headers.set(key, value);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function rewriteAssetRequest(request: Request, pathname: string): Request {
  const target = new URL(request.url);
  target.pathname = pathname;
  return new Request(target.toString(), {
    method: request.method,
    headers: request.headers,
  });
}

const SPA_ROUTE = /^\/(?:products|services|plans|blog|about|contact|legal|solutions|p)(?:\/[^.]+)*\/?$/;

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (path === '/api' || path.startsWith('/api/')) {
      const response = await handleApi(request, env, (promise) => ctx.waitUntil(promise));
      return withSecurityHeaders(response);
    }

    if (path === '/admin' || path === '/admin/') {
      if (request.method !== 'GET' && request.method !== 'HEAD') {
        return withSecurityHeaders(new Response('Method Not Allowed', { status: 405 }), {
          Allow: 'GET, HEAD',
          'X-Robots-Tag': 'noindex, nofollow',
          'Cache-Control': 'no-store',
        });
      }
      const response = await env.ASSETS.fetch(rewriteAssetRequest(request, '/admin.html'));
      return withSecurityHeaders(response, {
        'X-Robots-Tag': 'noindex, nofollow',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      });
    }

    if ((request.method === 'GET' || request.method === 'HEAD') && SPA_ROUTE.test(path)) {
      const response = await env.ASSETS.fetch(rewriteAssetRequest(request, '/index.html'));
      return withSecurityHeaders(response, {
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      });
    }

    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<WorkerEnv>;
