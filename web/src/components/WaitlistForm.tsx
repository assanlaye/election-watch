"use client";

import { useState, type FormEvent } from "react";

type Status = "idle" | "submitting" | "done" | "error";

export function WaitlistForm() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("submitting");
    setError("");

    const form = event.currentTarget;
    const data = new FormData(form);
    const payload = {
      fullName: String(data.get("fullName") || "").trim(),
      email: String(data.get("email") || "").trim(),
      matNumber: String(data.get("matNumber") || "").trim(),
      major: String(data.get("major") || "").trim(),
      whatsapp: String(data.get("whatsapp") || "").trim(),
      interest: String(data.get("interest") || "").trim(),
    };

    try {
      const res = await fetch("/api/waitlist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error || "Something went wrong. Try again.");
      }
      setStatus("done");
      form.reset();
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Something went wrong.");
    }
  }

  if (status === "done") {
    return (
      <div className="rounded-[1.75rem] bg-white p-8 shadow-bento sm:p-10">
        <p className="text-sm font-bold uppercase tracking-[0.18em] text-navy-deep">
          You are on the list
        </p>
        <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-navy">
          We will reach out when the pilot opens.
        </h2>
        <p className="mt-4 max-w-md text-base leading-relaxed text-mute">
          Thanks for signing up. Watch your email for an invite to test Election
          Watch during the campus pilot run.
        </p>
        <a
          href="/"
          className="mt-8 inline-flex items-center justify-center rounded-full bg-navy px-5 py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-navy-deep"
        >
          Back to home
        </a>
      </div>
    );
  }

  const field =
    "mt-2 w-full rounded-2xl border border-line bg-[#F5F5F7] px-4 py-3.5 text-sm text-navy outline-none transition placeholder:text-mute/70 focus:border-navy/30 focus:bg-white focus:ring-4 focus:ring-navy/10";
  const label = "text-sm font-semibold text-navy";

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-[1.75rem] bg-white p-6 shadow-bento sm:p-10"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="fullName" className={label}>
            Full name
          </label>
          <input
            id="fullName"
            name="fullName"
            required
            autoComplete="name"
            placeholder="Awa Jallow"
            className={field}
          />
        </div>

        <div>
          <label htmlFor="email" className={label}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@utg.edu.gm"
            className={field}
          />
        </div>

        <div>
          <label htmlFor="matNumber" className={label}>
            Mat number
          </label>
          <input
            id="matNumber"
            name="matNumber"
            autoComplete="off"
            placeholder="Optional"
            className={field}
          />
        </div>

        <div>
          <label htmlFor="major" className={label}>
            Major
          </label>
          <input
            id="major"
            name="major"
            required
            autoComplete="organization-title"
            placeholder="Computer Science"
            className={field}
          />
        </div>

        <div>
          <label htmlFor="whatsapp" className={label}>
            WhatsApp contact
          </label>
          <input
            id="whatsapp"
            name="whatsapp"
            type="tel"
            required
            autoComplete="tel"
            inputMode="tel"
            placeholder="+220 3XX XXXX"
            className={field}
          />
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="interest" className={label}>
            What do you want to test?
          </label>
          <textarea
            id="interest"
            name="interest"
            rows={4}
            placeholder="Voting flow, results, candidate profiles…"
            className={`${field} resize-y min-h-[120px]`}
          />
        </div>
      </div>

      {status === "error" ? (
        <p className="mt-4 text-sm font-medium text-[#b42318]">{error}</p>
      ) : null}

      <div
        className="mt-8 border-t border-line pt-6"
        style={{ display: "block" }}
      >
        <p
          className="mb-4 block w-full text-center text-sm text-mute"
          style={{ display: "block", width: "100%" }}
        >
          We only use this to invite you when the pilot opens.
        </p>
        <button
          type="submit"
          disabled={status === "submitting"}
          className="block w-full rounded-full bg-navy px-6 py-4 text-sm font-bold text-white shadow-soft transition hover:bg-navy-deep disabled:cursor-not-allowed disabled:opacity-60"
          style={{ display: "block", width: "100%" }}
        >
          {status === "submitting" ? "Joining…" : "Join the waitlist"}
        </button>
      </div>
    </form>
  );
}
