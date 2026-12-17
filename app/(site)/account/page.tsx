/**
 * MY ACCOUNT — /account. Signed-in members only; anyone else is sent to
 * the Join page's sign-in form.
 *
 *   • the member's QR code (Phase 3, Milestone 1): their scan link,
 *     `/r/<code>`, drawn on the server as an SVG; Download, Share and Copy
 *     link under it, and their RUSH Code
 *   • their points and invites: joined (confirmed, paid) and waiting
 *     (signed up, not confirmed yet)
 *   • their details, and sign out
 *
 * Rank, the leaderboard and rewards are the rest of Phase 3.
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Nav from "@/components/ui/Nav";
import AccountShell from "@/components/account/AccountShell";
import { QrActions, SignOutButton } from "@/components/account/AccountActions";
import { currentMember, pageOrigin } from "@/lib/auth/session";
import { qrSvg, referralLink } from "@/lib/referrals/qr";
import { referralStats, type ReferralStats } from "@/lib/referrals/store";
import { accountCopy } from "@/data/account";
import styles from "@/components/account/Account.module.css";

/** Per visitor (their session, their link): never prerendered or cached. */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "My account",
  robots: { index: false, follow: false },
};

const since = (d: Date) =>
  d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export default async function AccountPage({ searchParams }: PageProps<"/account">) {
  const member = await currentMember();
  if (!member) redirect("/join?signin=1#signup");

  const params = await searchParams;
  const c = accountCopy.account;
  const firstName = member.name.split(/\s+/)[0] || member.name;
  const notice = "welcome" in params ? c.welcome : "reset" in params ? c.resetDone : "";

  const link = referralLink(await pageOrigin(), member.rushCode);
  const svg = await qrSvg(link);
  let stats: ReferralStats | null = null;
  try {
    stats = await referralStats(member.id);
  } catch (error) {
    // The figures are a bonus: the QR still works without them.
    console.error("[account] referral stats failed:", (error as Error).message);
  }

  return (
    <>
      <Nav />
      <AccountShell eyebrow={c.eyebrow} titleWhite="" titleRed={c.greeting.replace("{name}", firstName)} wide>
        <div className={styles.panel}>
          {notice && (
            <p className={`${styles.notice} ${styles.noticeGood}`} role="status">
              {notice}
            </p>
          )}

          <section className={styles.code} aria-labelledby="rush-code-label">
            <p id="rush-code-label" className={styles.codeLabel}>
              {c.qr.label}
            </p>

            {/* The QR, framed like the merch's "Scan to join" art: red
                corner brackets round a white tile (scanners need the
                contrast and the quiet border). */}
            <figure className={styles.qr}>
              <div className={styles.qrFrame}>
                <span className={styles.qrCorners} aria-hidden="true" />
                <div
                  className={styles.qrTile}
                  role="img"
                  aria-label={c.qr.alt}
                  // Our own SVG, drawn by the `qrcode` package from the
                  // member's link — no visitor input in it.
                  dangerouslySetInnerHTML={{ __html: svg }}
                />
              </div>
              <figcaption className={styles.qrScan}>{c.qr.scan}</figcaption>
            </figure>

            <strong className={styles.codeValue}>{member.rushCode}</strong>
            <p className={styles.codeHelp}>{c.codeHelp}</p>
            <QrActions link={link} code={member.rushCode} />
          </section>

          {stats && (
            <section className={styles.stats} aria-label={c.stats.label}>
              <div className={styles.stat}>
                <strong className={styles.statValue}>{stats.points}</strong>
                <span className={styles.statLabel}>{c.stats.points}</span>
              </div>
              <div className={styles.stat}>
                <strong className={styles.statValue}>{stats.credited}</strong>
                <span className={styles.statLabel}>{c.stats.joined}</span>
              </div>
              <div className={styles.stat}>
                <strong className={styles.statValue}>{stats.pending}</strong>
                <span className={styles.statLabel}>{c.stats.waiting}</span>
              </div>
              {stats.pending > 0 && <p className={styles.statsHelp}>{c.stats.waitingHelp}</p>}
            </section>
          )}

          <dl className={styles.details}>
            <div className={styles.detail}>
              <dt>{c.details.name}</dt>
              <dd>{member.name}</dd>
            </div>
            <div className={styles.detail}>
              <dt>{c.details.username}</dt>
              <dd>@{member.username}</dd>
            </div>
            <div className={styles.detail}>
              <dt>{c.details.email}</dt>
              <dd>
                {member.email}
                {member.emailVerified && <span className={styles.badge}>{c.details.verified}</span>}
              </dd>
            </div>
            <div className={styles.detail}>
              <dt>{c.details.since}</dt>
              <dd>{since(member.createdAt)}</dd>
            </div>
          </dl>

          <div className={styles.next}>
            <p className={styles.nextTitle}>{c.next.title}</p>
            <p className={styles.nextBody}>{c.next.body}</p>
          </div>

          <div className={styles.signOut}>
            <SignOutButton />
          </div>
        </div>
      </AccountShell>
    </>
  );
}
