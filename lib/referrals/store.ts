/**
 * REFERRALS — in the database. Server-only. Phase 3, Milestone 1.
 *
 *   sign-up       recordReferral: if the new member came through someone's
 *                 code, a `referrals` row — pending, or already rejected /
 *                 held by the checks below
 *   email confirm creditReferral: a pending referral pays its inviter one
 *                 point (a `point_events` row), at most once
 *   account page  referralStats: the member's points and invites
 *
 * The rules themselves (codes, inbox matching, limits) are in ./rules.ts.
 * Every query is parameterised; nothing typed is spliced into SQL.
 */

import "server-only";
import { createHmac } from "node:crypto";
import { db } from "@/lib/db/client";
import { clientKey } from "@/lib/mail/rateLimit";
import {
  DAILY_CREDIT_LIMIT,
  REFERRAL_POINTS,
  SAME_NETWORK_LIMIT,
  emailKey,
  isDisposableEmail,
  normalizeCode,
  type ReferralReason,
  type ReferralStatus,
} from "./rules";

/**
 * A keyed hash of the visitor's network address — enough to tell "the same
 * network as before", never the address itself. Null when
 * REFERRAL_HASH_SECRET isn't set, or the address is unknown: the
 * same-network checks are then skipped (the others still apply).
 */
export function networkHash(request: Request): string | null {
  const secret = process.env.REFERRAL_HASH_SECRET?.trim();
  const ip = clientKey(request);
  if (!secret || !ip || ip === "local") return null;
  return createHmac("sha256", secret).update(ip).digest("hex");
}

export interface Referrer {
  id: string;
  username: string;
  emailKey: string | null;
  signupIpHash: string | null;
}

/** The member a code belongs to, or null (not a code, or nobody's). */
export async function findReferrer(input: unknown): Promise<Referrer | null> {
  const code = normalizeCode(input);
  if (!code) return null;
  const [row] = await db()<{ id: string; username: string; email_key: string | null; signup_ip_hash: string | null }[]>`
    select id, username, email_key, signup_ip_hash from users where rush_code = ${code}`;
  return row
    ? { id: String(row.id), username: row.username, emailKey: row.email_key, signupIpHash: row.signup_ip_hash }
    : null;
}

/** How a sign-up through someone's code starts out, by the checks in
    ./rules.ts. */
async function decideAtSignUp(
  referrer: Referrer,
  referred: { id: string; email: string; ipHash: string | null },
): Promise<{ status: ReferralStatus; reason: ReferralReason | null }> {
  if (isDisposableEmail(referred.email)) return { status: "rejected", reason: "disposable-email" };

  const key = emailKey(referred.email);
  if (referrer.emailKey && referrer.emailKey === key) return { status: "rejected", reason: "same-person" };

  const sameInbox = await db()`select 1 from users where email_key = ${key} and id <> ${referred.id} limit 1`;
  if (sameInbox.length > 0) return { status: "rejected", reason: "duplicate-email" };

  if (referred.ipHash) {
    if (referrer.signupIpHash && referrer.signupIpHash === referred.ipHash) {
      return { status: "held", reason: "same-network" };
    }
    const [{ count }] = await db()<{ count: number }[]>`
      select count(*)::int as count
      from referrals r join users u on u.id = r.referred_id
      where r.referrer_id = ${referrer.id}
        and u.signup_ip_hash = ${referred.ipHash}
        and u.id <> ${referred.id}
        and r.created_at > now() - interval '24 hours'`;
    if (count >= SAME_NETWORK_LIMIT) return { status: "held", reason: "network-burst" };
  }

  return { status: "pending", reason: null };
}

/**
 * Records that a new member signed up through `code` (their QR or link).
 * Nothing happens for a code that isn't anyone's, or the member's own.
 * Never throws for a bad code; a database error is the caller's to log —
 * the sign-up itself has already succeeded.
 */
export async function recordReferral(input: {
  code: unknown;
  referred: { id: string; email: string; ipHash: string | null };
}): Promise<{ status: ReferralStatus; reason: ReferralReason | null } | null> {
  const referrer = await findReferrer(input.code);
  if (!referrer || referrer.id === input.referred.id) return null;

  const decision = await decideAtSignUp(referrer, input.referred);
  const code = normalizeCode(input.code)!;
  const rows = await db()`
    insert into referrals (referrer_id, referred_id, code, status, reason, decided_at)
    values (${referrer.id}, ${input.referred.id}, ${code}, ${decision.status}, ${decision.reason},
            ${decision.status === "pending" ? null : new Date()})
    on conflict (referred_id) do nothing
    returning id`;
  return rows.length > 0 ? decision : null;
}

/**
 * The referred member has confirmed their email: their pending referral
 * pays its inviter — unless the inviter is past the daily limit, when it's
 * held for review instead. Safe to call more than once: a referral leaves
 * "pending" in the same transaction that pays it, and the ledger's unique
 * index allows one payout per referral.
 */
export async function creditReferral(referredId: string): Promise<ReferralStatus | null> {
  return db().begin(async (tx) => {
    const [ref] = await tx<{ id: string; referrer_id: string }[]>`
      select id, referrer_id from referrals
      where referred_id = ${referredId} and status = 'pending'
      for update`;
    if (!ref) return null;

    const [{ count }] = await tx<{ count: number }[]>`
      select count(*)::int as count from referrals
      where referrer_id = ${ref.referrer_id} and status = 'credited'
        and decided_at > now() - interval '24 hours'`;
    if (count >= DAILY_CREDIT_LIMIT) {
      await tx`update referrals set status = 'held', reason = 'daily-limit', decided_at = now() where id = ${ref.id}`;
      return "held";
    }

    await tx`update referrals set status = 'credited', decided_at = now() where id = ${ref.id}`;
    await tx`
      insert into point_events (user_id, points, reason, referral_id)
      values (${ref.referrer_id}, ${REFERRAL_POINTS}, 'referral', ${ref.id})
      on conflict do nothing`;
    return "credited";
  });
}

export interface ReferralStats {
  /** Every point in the member's ledger. */
  points: number;
  /** Friends who joined and confirmed through the member's code. */
  credited: number;
  /** Friends who joined but haven't confirmed their email yet. */
  pending: number;
}

export async function referralStats(userId: string): Promise<ReferralStats> {
  const [row] = await db()<ReferralStats[]>`
    select
      coalesce((select sum(points) from point_events where user_id = ${userId}), 0)::int as points,
      (select count(*) from referrals where referrer_id = ${userId} and status = 'credited')::int as credited,
      (select count(*) from referrals where referrer_id = ${userId} and status = 'pending')::int as pending`;
  return row ?? { points: 0, credited: 0, pending: 0 };
}
