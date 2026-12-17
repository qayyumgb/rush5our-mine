/**
 * GET /api/referral/<code> — who a code belongs to, for the Join page's
 * "@username invited you" line. Phase 3, Milestone 1.
 *
 * Answers only the public username (it's on the leaderboard anyway), or
 * null. Rate-limited per address so it can't be used to list members.
 */

import { dbConfigured } from "@/lib/db/client";
import { checkRateLimit, clientKey } from "@/lib/mail/rateLimit";
import { findReferrer } from "@/lib/referrals/store";

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request, ctx: RouteContext<"/api/referral/[code]">) {
  const rate = checkRateLimit(`referral-lookup:${clientKey(request)}`, 30);
  if (!rate.allowed) return Response.json({ inviter: null }, { status: 429, headers });
  if (!dbConfigured()) return Response.json({ inviter: null }, { headers });

  const { code } = await ctx.params;
  try {
    const referrer = await findReferrer(code);
    return Response.json({ inviter: referrer ? referrer.username : null }, { headers });
  } catch (error) {
    console.error("[referral] lookup failed:", (error as Error).message);
    return Response.json({ inviter: null }, { headers });
  }
}
