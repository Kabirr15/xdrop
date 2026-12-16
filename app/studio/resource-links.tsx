"use client";

import Link from "next/link";
import { useState } from "react";

export function ResourceLinks({
  slug,
  compact = false,
}: {
  slug: string;
  compact?: boolean;
}) {
  const [copyStatus, setCopyStatus] = useState("");
  const href = "/kit/" + slug;

  async function copyLink() {
    const url = new URL(href, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus("Link copied.");
    } catch {
      setCopyStatus(url);
    }
  }

  return (
    <>
      <div className={compact ? "library-link-group" : "publication-links"}>
        <Link href={href}>{compact ? "Open ↗" : "Open resource ↗"}</Link>
        <button
          className={compact ? undefined : "studio-link"}
          type="button"
          onClick={copyLink}
        >
          {compact ? "Copy link" : "Copy resource link"}
        </button>
      </div>
      {copyStatus && (
        <p className="library-feedback" role="status">
          {copyStatus}
        </p>
      )}
    </>
  );
}
