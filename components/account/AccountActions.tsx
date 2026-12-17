"use client";

/**
 * MY ACCOUNT — the buttons: the QR's Download / Share / Copy link, copy
 * the RUSH Code, and sign out.
 */

import { useState, useSyncExternalStore } from "react";
import { accountCopy } from "@/data/account";
import { postAuth } from "./fields";
import styles from "./Account.module.css";

export function CopyCode({ code }: { code: string }) {
  const c = accountCopy.account;
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // No clipboard (an old browser, or permission refused): the code
      // itself is selectable with one tap.
    }
  };

  return (
    <button type="button" className={styles.ghost} onClick={copy} aria-live="polite">
      {copied ? c.copied : c.copy}
    </button>
  );
}

/** Whether this browser has a share sheet; it never changes, so there's
    nothing to subscribe to. */
const noSubscribe = () => () => {};
const hasShareSheet = () => typeof navigator.share === "function";

/** Writes text to the clipboard; false if the browser won't. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * The QR's buttons (Phase 3, Milestone 1):
 *   • Download   the QR as a PNG (app/api/account/qr)
 *   • Share      the phone's share sheet — with the QR image where the
 *                phone can share files, else the link; hidden on browsers
 *                without a share sheet
 *   • Copy link  the member's scan link
 */
export function QrActions({ link, code }: { link: string; code: string }) {
  const c = accountCopy.account.qr;
  // Known only in the browser: false on the server and in the first
  // render, so the server's HTML and the client's agree.
  const canShare = useSyncExternalStore(noSubscribe, hasShareSheet, () => false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);

  const text = c.shareText.replace("{code}", code);

  const share = async () => {
    if (busy) return;
    setBusy(true);
    try {
      let files: File[] | undefined;
      try {
        const res = await fetch("/api/account/qr", { cache: "no-store" });
        if (res.ok) {
          const file = new File([await res.blob()], `rush5our-qr-${code}.png`, { type: "image/png" });
          if (navigator.canShare?.({ files: [file] })) files = [file];
        }
      } catch {
        // No image: the link alone is shared.
      }
      await navigator.share(files ? { files, text: `${text} ${link}` } : { text, url: link });
    } catch {
      // Closed the share sheet, or the browser refused: nothing to do.
    } finally {
      setBusy(false);
    }
  };

  const copyLink = async () => {
    if (await copyText(link)) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className={styles.qrActions}>
      <a className={styles.ghost} href="/api/account/qr?download" download={`rush5our-qr-${code}.png`}>
        {c.download}
      </a>
      {canShare && (
        <button type="button" className={styles.ghost} onClick={share} disabled={busy}>
          {c.share}
        </button>
      )}
      <button type="button" className={styles.ghost} onClick={copyLink} aria-live="polite">
        {copied ? c.copiedLink : c.copyLink}
      </button>
    </div>
  );
}

export function SignOutButton() {
  const c = accountCopy.account;
  const [busy, setBusy] = useState(false);

  const signOut = async () => {
    if (busy) return;
    setBusy(true);
    const res = await postAuth("/api/auth/signout", {});
    window.location.assign(res.ok && res.redirect ? res.redirect : "/join?signin=1#signup");
  };

  return (
    <button type="button" className={styles.ghost} onClick={signOut} disabled={busy}>
      {busy && <span className={styles.spinner} aria-hidden="true" />}
      {busy ? c.signingOut : c.signOut}
    </button>
  );
}
