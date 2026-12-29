import { clerkMiddleware } from "@clerk/nextjs/server";

// Next.js 16 calls the middleware file "proxy". Clerk runs only on the member pages, so every
// public page (events, restaurants, maps) stays static and cookie-free. Each member page still
// checks the session itself with auth() (Clerk's recommended pattern), this only sets it up.
export default clerkMiddleware();

export const config = {
  matcher: ["/sign-in/:path*", "/sign-up/:path*", "/claim/:path*", "/my-listings/:path*", "/admin/:path*", "/account/:path*"],
};
