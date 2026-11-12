import { NextResponse } from "next/server";

import {
  persistWaitlistEntry,
  type WaitlistEntry,
} from "@/lib/waitlistStore";

function isEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export async function POST(request: Request) {
  let body: Partial<WaitlistEntry>;
  try {
    body = (await request.json()) as Partial<WaitlistEntry>;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const entry: WaitlistEntry = {
    fullName: String(body.fullName || "").trim(),
    email: String(body.email || "").trim().toLowerCase(),
    major: String(body.major || "").trim(),
    whatsapp: String(body.whatsapp || "").trim(),
    interest: String(body.interest || "").trim(),
    createdAt: new Date().toISOString(),
  };

  if (!entry.fullName || !entry.email || !entry.major || !entry.whatsapp) {
    return NextResponse.json(
      { error: "Please complete the required fields." },
      { status: 400 },
    );
  }

  if (!isEmail(entry.email)) {
    return NextResponse.json(
      { error: "Please enter a valid email address." },
      { status: 400 },
    );
  }

  try {
    const result = await persistWaitlistEntry(entry);
    return NextResponse.json({
      ok: true,
      alreadyJoined: result.alreadyJoined,
      backend: result.backend,
      emailed: result.emailed,
    });
  } catch (err) {
    console.error("waitlist persist failed", err);
    const message =
      err instanceof Error && err.message.includes("DATABASE_URL")
        ? "Waitlist storage is not configured. Set DATABASE_URL."
        : "Could not save your signup. Please try again.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
