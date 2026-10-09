"use client";

import { useState } from "react";

/**
 * Invite someone to this table: the phone's share sheet (WhatsApp, Telegram,
 * Messages…) where available, otherwise copy the link.
 */
export function InviteButton({ className = "", label = "Invite friends", seatsLeft }: { className?: string; label?: string; seatsLeft?: number }) {
  const [copied, setCopied] = useState(false);
  const invite = async () => {
    const url = window.location.href;
    const text =
      seatsLeft && seatsLeft > 0
        ? `Join my Teexas poker table — ${seatsLeft} seat${seatsLeft > 1 ? "s" : ""} left. Nobody sees your cards, not even the house.`
        : "Join my Teexas poker table. Nobody sees your cards, not even the house.";
    if (navigator.share) {
      try {
        await navigator.share({ title: "Teexas Hold'em", text, url });
        return;
      } catch {
        /* cancelled or unavailable: fall back to copying */
      }
    }
    await navigator.clipboard.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };
  return (
    <button onClick={invite} className={className}>
      {copied ? "Link copied · paste it to a friend" : label}
    </button>
  );
}
