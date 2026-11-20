import { NextResponse, type NextRequest } from "next/server";

// shortcut: anonymous per-browser identity; replace with real auth (Better Auth) in v1.1 and merge the anon user.
export function proxy(request: NextRequest) {
  if (request.cookies.has("folio_uid")) return NextResponse.next();

  const id = crypto.randomUUID();
  request.cookies.set("folio_uid", id); // visible to this same request's server code
  const res = NextResponse.next({ request: { headers: request.headers } });
  res.cookies.set("folio_uid", id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 400,
    path: "/",
  });
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|ico|webmanifest)$).*)"],
};
