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
    matNumber: String(body.matNumber || "").trim(),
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
    });
  } catch (err) {
    console.error("waitlist persist failed", err);
    return NextResponse.json(
      { error: "Could not save your signup. Please try again." },
      { status: 500 },
    );
  }
}
