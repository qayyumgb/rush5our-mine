/**
 * REFERRALS — the rules, as plain functions (no database, no request).
 * Phase 3, Milestone 1.
 *
 * A member's RUSH Code (e.g. "R5-7KQ2MX") is their referral code: their QR
 * opens `/r/<code>`, which carries it to the Join page. A point is earned
 * only when the person who signed up through it CONFIRMS THEIR EMAIL — a
 * scan, or an unconfirmed sign-up, earns nothing — and only once per new
 * account. On top of that, a sign-up can't count when it is plainly the
 * same person or a throwaway (see `decideAtSignUp` in ./store.ts):
 *
 *   rejected  the inviter's own inbox under another spelling, an inbox that
 *             already has an account, or a throwaway email service
 *   held      the same network as the inviter, a burst of sign-ups from one
 *             network, or past the daily limit — no point unless approved
 *             later (the admin panel, Phase 3.7)
 */

/** The cookie that remembers which code a visitor arrived with, so the
    sign-up still counts if they look around before joining. */
export const REF_COOKIE = "r5_ref";
export const REF_COOKIE_DAYS = 30;

/** Points paid for one confirmed referral. */
export const REFERRAL_POINTS = 1;

/** Credited referrals per inviter per 24 hours; more are held for review. */
export const DAILY_CREDIT_LIMIT = 25;

/** Sign-ups for one inviter from one network per 24 hours before further
    ones are held (a household or a campus Wi-Fi can share a network). */
export const SAME_NETWORK_LIMIT = 3;

const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
const CODE_RE = new RegExp(`^R5-[${CODE_ALPHABET}]{6}$`);

/**
 * A RUSH Code as stored ("R5-7KQ2MX"), from whatever arrived — a QR's
 * path, a typed code with or without the "R5-", any letter case — or null
 * if it can't be one.
 */
export function normalizeCode(input: unknown): string | null {
  if (typeof input !== "string") return null;
  let s = input.trim().toUpperCase().replace(/\s+/g, "");
  if (s.length > 20) return null;
  if (/^R5-?/.test(s)) s = s.replace(/^R5-?/, "");
  const code = `R5-${s}`;
  return CODE_RE.test(code) ? code : null;
}

const GMAIL = new Set(["gmail.com", "googlemail.com"]);

/**
 * The address as one inbox sees it: lower case, any "+tag" dropped, and
 * Gmail's ignored dots removed — alex+1@gmail.com, a.lex@googlemail.com and
 * alex@gmail.com all give "alex@gmail.com". db/schema.sql backfills
 * existing members with the same rule.
 */
export function emailKey(email: string): string {
  const lower = email.trim().toLowerCase();
  const at = lower.lastIndexOf("@");
  if (at < 1) return lower;
  let local = lower.slice(0, at).replace(/\+.*$/, "");
  let domain = lower.slice(at + 1);
  if (GMAIL.has(domain)) {
    local = local.replace(/\./g, "");
    domain = "gmail.com";
  }
  return `${local}@${domain}`;
}

/**
 * Throwaway-inbox services: an account made with one can still join, but
 * its sign-up never earns anyone a point. Not exhaustive — the commonest.
 */
const DISPOSABLE = new Set([
  "10minutemail.com",
  "10minutemail.net",
  "20minutemail.com",
  "33mail.com",
  "anonaddy.me",
  "burnermail.io",
  "byom.de",
  "discard.email",
  "dispostable.com",
  "dropmail.me",
  "emailondeck.com",
  "fakeinbox.com",
  "fakemail.net",
  "getairmail.com",
  "getnada.com",
  "guerrillamail.biz",
  "guerrillamail.com",
  "guerrillamail.de",
  "guerrillamail.net",
  "guerrillamail.org",
  "guerrillamailblock.com",
  "harakirimail.com",
  "inboxkitten.com",
  "maildrop.cc",
  "mailinator.com",
  "mailinator.net",
  "mailnesia.com",
  "mailpoof.com",
  "mintemail.com",
  "moakt.com",
  "mohmal.com",
  "mytemp.email",
  "nada.email",
  "sharklasers.com",
  "spamgourmet.com",
  "temp-mail.io",
  "temp-mail.org",
  "tempail.com",
  "tempmail.com",
  "tempmail.dev",
  "tempmail.net",
  "tempmailo.com",
  "tempr.email",
  "throwawaymail.com",
  "trashmail.com",
  "trashmail.de",
  "trashmail.net",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
]);

export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@").pop() ?? "";
  return DISPOSABLE.has(domain);
}

/** Why a referral didn't pay out, in words a member or the admin can read. */
export type ReferralReason =
  | "disposable-email"
  | "same-person"
  | "duplicate-email"
  | "same-network"
  | "network-burst"
  | "daily-limit";

export type ReferralStatus = "pending" | "credited" | "held" | "rejected";
