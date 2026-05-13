import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';

const publicRoutes = ['/auth/login', '/auth/signup'];

export async function middleware(request) {
  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Refresh session
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // If user is not logged in and trying to access protected route
  if (!user && !publicRoutes.includes(pathname) && pathname !== '/') {
    return NextResponse.redirect(new URL('/auth/login', request.url));
  }

  // If user is logged in and trying to access auth routes
  if (user && publicRoutes.includes(pathname)) {
    return NextResponse.redirect(new URL('/messages', request.url));
  }

  // If accessing root path
  if (pathname === '/') {
    if (user) {
      return NextResponse.redirect(new URL('/messages', request.url));
    } else {
      return NextResponse.redirect(new URL('/auth/login', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico).*)',
  ],
};
