/**
 * MY ACCOUNT — the words on the account page (app/(site)/account). Sign
 * up, sign in, forgot and reset password are all faces of the Join page's
 * panel (data/join.ts).
 *
 * No mockups exist for these screens yet: they're set in the Join page's
 * manner. Replace the copy freely; the components only read this file.
 */

export interface AccountCopy {
  account: {
    eyebrow: string;
    /** "{name}" is replaced with the member's first name. */
    greeting: string;
    welcome: string;
    resetDone: string;
    codeLabel: string;
    codeHelp: string;
    copy: string;
    copied: string;
    /** The member's QR and its buttons (Phase 3, Milestone 1). */
    qr: {
      label: string;
      scan: string;
      alt: string;
      download: string;
      share: string;
      copyLink: string;
      copiedLink: string;
      /** The message a share sends with the link; "{code}" is the code. */
      shareText: string;
    };
    /** Under the QR: the member's points and invites. */
    stats: { label: string; points: string; joined: string; waiting: string; waitingHelp: string };
    details: { name: string; username: string; email: string; since: string; verified: string };
    next: { title: string; body: string };
    signOut: string;
    signingOut: string;
  };
}

export const accountCopy: AccountCopy = {
  account: {
    eyebrow: "My account",
    greeting: "Hey {name}.",
    welcome: "Your email is confirmed. You’re officially part of the movement.",
    resetDone: "Your new password is saved.",
    codeLabel: "Your RUSH Code",
    codeHelp:
      "Show it on your phone or share your link. When a friend joins through it and confirms their email, you get a point.",
    copy: "Copy code",
    copied: "Copied",
    qr: {
      label: "Your QR code",
      scan: "Scan to join",
      alt: "Your RUSH 5OUR QR code. Scanning it opens the site with your code attached.",
      download: "Download",
      share: "Share",
      copyLink: "Copy link",
      copiedLink: "Link copied",
      shareText: "Join the movement with my RUSH Code {code}.",
    },
    stats: {
      label: "Your points and invites",
      points: "Points",
      joined: "Joined",
      waiting: "Waiting",
      waitingHelp: "Joined but not confirmed their email yet. Their point lands when they do.",
    },
    details: {
      name: "Name",
      username: "Username",
      email: "Email",
      since: "Member since",
      verified: "Confirmed",
    },
    next: {
      title: "What’s next",
      body: "Your full dashboard — rank, the leaderboard and rewards — is on its way. Every point you earn now counts.",
    },
    signOut: "Sign out",
    signingOut: "Signing out…",
  },
};
