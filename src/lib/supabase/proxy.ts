import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { checkRateLimit, getApiRateLimitConfig } from '@/lib/rateLimit';
import { getSupabaseEnv } from '@/lib/supabase/env';

function isPublicPathname(pathname: string): boolean {
  return (
    pathname === '/welcome' ||
    pathname === '/login' ||
    pathname === '/reset-password' ||
    pathname === '/api/health' ||
    pathname.startsWith('/auth/') ||
    pathname === '/manifest.webmanifest' ||
    pathname.startsWith('/apple-icon') ||
    pathname.startsWith('/opengraph-image') ||
    pathname.startsWith('/twitter-image')
  );
}

function getClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) return realIp;
  return 'local';
}

function getSafeNextPath(nextParam: string | null): string {
  if (nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')) {
    return nextParam;
  }
  return '/';
}

function redirectPreservingCookies(
  targetUrl: URL,
  sourceResponse: NextResponse
): NextResponse {
  const redirectResponse = NextResponse.redirect(targetUrl);
  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  return redirectResponse;
}

function jsonPreservingCookies(
  body: unknown,
  status: number,
  sourceResponse: NextResponse,
  extraHeaders?: Record<string, string>
): NextResponse {
  const jsonResponse = NextResponse.json(body, {
    status,
    headers: extraHeaders,
  });
  for (const cookie of sourceResponse.cookies.getAll()) {
    jsonResponse.cookies.set(cookie);
  }
  return jsonResponse;
}

export async function updateSession(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;
  const isApiRoute = pathname.startsWith('/api/') && pathname !== '/api/health';

  const env = getSupabaseEnv();
  if (!env) {
    if (isApiRoute) {
      const cfg = getApiRateLimitConfig(pathname);
      const rate = checkRateLimit(
        `${getClientIp(request)}:${cfg.bucket}`,
        cfg.limit,
        cfg.windowMs
      );
      if (!rate.allowed) {
        return NextResponse.json(
          {
            error:
              'Terlalu banyak permintaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.',
          },
          {
            status: 429,
            headers: { 'Retry-After': String(rate.retryAfterSeconds) },
          }
        );
      }
    }
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        supabaseResponse = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  // Verify JWT signature & refresh session cookies using getClaims()
  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims ?? null;

  if (isApiRoute) {
    if (!claims) {
      return jsonPreservingCookies(
        {
          error:
            'Sesi login diperlukan untuk mengakses layanan AI. Silakan masuk terlebih dahulu.',
        },
        401,
        supabaseResponse
      );
    }

    const cfg = getApiRateLimitConfig(pathname);
    const rateKey = `${claims.sub ?? getClientIp(request)}:${cfg.bucket}`;
    const rate = checkRateLimit(rateKey, cfg.limit, cfg.windowMs);
    if (!rate.allowed) {
      return jsonPreservingCookies(
        {
          error:
            'Terlalu banyak permintaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.',
        },
        429,
        supabaseResponse,
        { 'Retry-After': String(rate.retryAfterSeconds) }
      );
    }

    return supabaseResponse;
  }

  const isPublic = isPublicPathname(pathname);

  if (!claims && !isPublic) {
    if (pathname === '/') {
      const welcomeUrl = request.nextUrl.clone();
      welcomeUrl.pathname = '/welcome';
      welcomeUrl.search = '';
      return redirectPreservingCookies(welcomeUrl, supabaseResponse);
    }

    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    const requestedTarget = `${pathname}${search}`;
    if (requestedTarget && requestedTarget !== '/') {
      loginUrl.searchParams.set('next', requestedTarget);
    }
    return redirectPreservingCookies(loginUrl, supabaseResponse);
  }

  if (claims && pathname === '/login') {
    const targetUrl = new URL(
      getSafeNextPath(request.nextUrl.searchParams.get('next')),
      request.url
    );
    return redirectPreservingCookies(targetUrl, supabaseResponse);
  }

  return supabaseResponse;
}
