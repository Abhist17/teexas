"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

/** Share and copy buttons for a profile (and an "edit name" hint on your own). */
export function ProfileActions({ path, text, imageQuery }: { path: string; text: string; imageQuery: string }) {
  const [copied, setCopied] = useState(false);
  const [url, setUrl] = useState(path);
  useEffect(() => {
    setUrl(`${window.location.origin}${path}`);
    // Warm the share image so X shows it the moment the post goes out.
    fetch(`/api/pcard?${imageQuery}`).catch(() => {});
  }, [path, imageQuery]);
  return (
    <div className="mt-8 flex flex-wrap gap-3">
      <a
        className="btn btn-seal"
        href={`https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`}
        target="_blank"
        rel="noopener noreferrer"
      >
        Share on X
      </a>
      <button
        className="btn btn-paper"
        onClick={() => {
          navigator.clipboard.writeText(url).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 1600);
        }}
      >
        {copied ? "Link copied" : "Copy link"}
      </button>
      <Link href="/lobby" className="btn btn-ink">
        Play
      </Link>
    </div>
  );
}
