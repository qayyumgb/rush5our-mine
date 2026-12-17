/**
 * REFERRALS — a member's QR code. Server-only. Phase 3, Milestone 1.
 *
 * The QR holds the member's scan link, `<site>/r/<code>` — the code without
 * its "R5-", to keep the link short and the QR's squares large (it scans
 * from further away and off a cracked screen). Black on white with a quiet
 * border, as scanners expect; the page frames it in the brand around it.
 */

import "server-only";
import QRCode from "qrcode";

/** The member's scan link on this site. */
export function referralLink(origin: string, rushCode: string): string {
  return `${origin}/r/${rushCode.replace(/^R5-/, "")}`;
}

const OPTIONS = {
  // "M" survives ~15% damage — a scratched screen, a smudged print.
  errorCorrectionLevel: "M" as const,
  color: { dark: "#0a0a0a", light: "#ffffff" },
};

/** The QR as an SVG document (sharp at any size), for the account page. */
export function qrSvg(link: string): Promise<string> {
  return QRCode.toString(link, { ...OPTIONS, type: "svg", margin: 2 });
}

/** The QR as a PNG, for downloading and sharing. */
export function qrPng(link: string, size = 1024): Promise<Buffer> {
  return QRCode.toBuffer(link, { ...OPTIONS, type: "png", width: size, margin: 3 });
}
