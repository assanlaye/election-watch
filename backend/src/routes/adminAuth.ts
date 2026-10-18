import { Hono } from "hono";
import { z } from "zod";
import {
  authenticateAdmin,
  requireAuth,
  signToken,
} from "../lib/auth.js";
import { appendAuditLog } from "../lib/audit.js";

export const adminAuthRoutes = new Hono();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

adminAuthRoutes.post("/login", async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return c.json({ error: "Username and password required" }, 400);
  }

  const result = await authenticateAdmin(
    parsed.data.username.trim(),
    parsed.data.password,
  );
  if ("error" in result) {
    return c.json({ error: result.error }, 401);
  }

  const token = await signToken(result);
  await appendAuditLog({
    actorRole: result.role,
    actorName: result.username,
    action: "auth.login",
    details: `role=${result.role}`,
  });

  return c.json({
    token,
    session: {
      role: result.role,
      username: result.username,
      officerId: result.officerId ?? null,
    },
  });
});

adminAuthRoutes.post("/logout", requireAuth, async (c) => {
  const session = c.get("session");
  await appendAuditLog({
    actorRole: session.role,
    actorName: session.username,
    action: "auth.logout",
  });
  return c.json({ ok: true });
});

adminAuthRoutes.get("/me", requireAuth, async (c) => {
  const session = c.get("session");
  return c.json({
    role: session.role,
    username: session.username,
    officerId: session.officerId ?? null,
  });
});
