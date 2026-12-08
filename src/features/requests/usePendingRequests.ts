"use client";
import { useEffect, useState } from "react";

/** Pending purchase-request count for the nav badge + top banner. Refreshes every 30s, on focus, and on "requests-changed". */
export function usePendingRequests() {
  const [summary, setSummary] = useState({ pending: 0, unseen: 0 });

  useEffect(() => {
    let off = false;
    const load = () =>
      fetch("/api/purchase-requests/summary", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (!off && d) setSummary({ pending: d.pending ?? 0, unseen: d.unseen ?? 0 }); })
        .catch(() => {});
    load();
    const timer = setInterval(load, 30_000);
    window.addEventListener("requests-changed", load);
    window.addEventListener("focus", load);
    return () => {
      off = true;
      clearInterval(timer);
      window.removeEventListener("requests-changed", load);
      window.removeEventListener("focus", load);
    };
  }, []);

  return summary;
}
