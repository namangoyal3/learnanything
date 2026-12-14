"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import { TRIAL_INTENT_COOKIE, hasTrialIntent } from "@/lib/trial-intent";

/**
 * Picks the trial back up for a visitor who asked for it before signing in.
 *
 * POST /api/billing/start-trial answers 401 to a signed-out visitor (GA4 shows
 * that as trial_start_attempt + trial_start_blocked "not_authenticated") and
 * leaves a short-lived `trial_intent` cookie. Before this banner, the visitor
 * was sent to /signup and the trial they asked for was silently dropped.
 *
 * The trial still starts only when the signed-in person clicks, through the
 * same route and the same once-per-account rule — nothing is granted silently.
 */
export default function TrialResumeBanner() {
  const [visible, setVisible] = useState(false);
  const [starting, setStarting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    if (hasTrialIntent(document.cookie)) setVisible(true);
  }, []);

  function forgetIntent() {
    document.cookie = `${TRIAL_INTENT_COOKIE}=; Max-Age=0; path=/; SameSite=Lax`;
  }

  async function startTrial() {
    if (starting) return;
    setStarting(true);
    setMessage(null);
    try {
      const res = await fetch("/api/billing/start-trial", { method: "POST" });
      forgetIntent();
      if (res.ok) {
        window.location.reload();
        return;
      }
      setVisible(false);
      if (res.status === 403) {
        alert("This account has already used its free trial. Upgrade to Pro to continue.");
      } else {
        alert("Something went wrong starting the trial. Please try again from the pricing page.");
      }
    } catch {
      setMessage("Could not start the trial. Check your connection and try again.");
    } finally {
      setStarting(false);
    }
  }

  if (!visible) return null;

  return (
    <div className="bg-[var(--bg-card)] border border-[var(--green-primary)]/30 mx-4 mt-4 rounded-2xl px-4 py-3">
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--green-primary)]/15 flex items-center justify-center border border-[var(--green-primary)]/25 flex-shrink-0">
            <Sparkles size={16} className="text-[var(--green-primary)]" />
          </div>
          <div>
            <p className="text-sm font-black text-white">Your 3-day Pro trial is ready</p>
            <p className="text-xs text-[var(--text-secondary)]">
              You asked for it before signing in. One click starts it — no card, no auto-renewal.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            onClick={startTrial}
            disabled={starting}
            className="rounded-xl bg-[var(--green-primary)] px-4 py-2 text-xs font-black text-black hover:opacity-90 transition-opacity disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {starting ? "Starting…" : "Start my 3-day trial"}
          </button>
          <button
            onClick={() => {
              forgetIntent();
              setVisible(false);
            }}
            className="rounded-xl border border-[var(--border-color)] px-3 py-2 text-xs font-bold text-[var(--text-secondary)] hover:text-white transition-colors"
          >
            Not now
          </button>
        </div>
      </div>
      {message && <p className="text-xs font-bold text-[var(--text-secondary)] mt-2">{message}</p>}
    </div>
  );
}
