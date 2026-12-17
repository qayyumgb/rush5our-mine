/**
 * GET /r/<code> — where a member's QR code (and their shared link) leads.
 * Phase 3, Milestone 1.
 *
 * A code that belongs to a member is remembered in the `r5_ref` cookie for
 * 30 days — so the sign-up still counts if the visitor looks around the
 * site first — and the visitor lands on the Join page's sign-up form with
 * the code attached, where it says who invited them. Anything else (a
 * mistyped code, nobody's code) just opens the Join page.
 *
 * A scan by itself writes nothing and earns nothing: the inviter is only
 * paid when the visitor signs up AND confirms their email
 * (app/api/auth/signup, app/api/auth/verify; lib/referrals).
 */

import { NextResponse } from "next/server";
import { isHttps, siteOrigin } from "@/lib/auth/session";
import { dbConfigured } from "@/lib/db/client";
import { REF_COOKIE, REF_COOKIE_DAYS, normalizeCode } from "@/lib/referrals/rules";
import { findReferrer } from "@/lib/referrals/store";

const NO_STORE = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

export async function GET(request: Request, ctx: RouteContext<"/r/[code]">) {
  const origin = siteOrigin(request);
  const { code: raw } = await ctx.params;

  let code = normalizeCode(safeDecode(raw));
  if (code && dbConfigured()) {
    try {
      if (!(await findReferrer(code))) code = null;
    } catch (error) {
      console.error("[r] code lookup failed:", (error as Error).message);
      code = null;
    }
  } else {
    code = null;
  }

  if (!code) return NextResponse.redirect(`${origin}/join#signup`, { status: 303, headers: NO_STORE });

  const res = NextResponse.redirect(`${origin}/join?ref=${encodeURIComponent(code)}#signup`, {
    status: 303,
    headers: NO_STORE,
  });
  // The latest invite wins: someone who scans two friends' codes is
  // credited to the one they joined from.
  res.cookies.set(REF_COOKIE, code, {
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(request),
    path: "/",
    maxAge: REF_COOKIE_DAYS * 24 * 60 * 60,
  });
  return res;
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
}
