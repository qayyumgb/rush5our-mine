/**
 * GET /api/account/qr — the signed-in member's QR code as a PNG download
 * (the account page's "Download" button, and the image its "Share" sends).
 * Phase 3, Milestone 1.
 *
 * Signed-in members only; never cached (it's personal).
 */

import { currentMember, siteOrigin } from "@/lib/auth/session";
import { qrPng, referralLink } from "@/lib/referrals/qr";

export async function GET(request: Request) {
  const member = await currentMember();
  if (!member) return Response.json({ error: "Not signed in." }, { status: 401, headers: { "Cache-Control": "no-store" } });

  const png = await qrPng(referralLink(siteOrigin(request), member.rushCode));
  const name = `rush5our-qr-${member.rushCode}.png`;
  const download = new URL(request.url).searchParams.has("download");
  return new Response(new Uint8Array(png), {
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="${name}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
