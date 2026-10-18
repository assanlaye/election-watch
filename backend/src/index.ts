import { serve } from "@hono/node-server";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { env } from "./lib/env.js";
import { publicRoutes } from "./routes/public.js";
import { adminAuthRoutes } from "./routes/adminAuth.js";
import { adminRoutes } from "./routes/admin.js";
import "./types/hono.js";

const app = new Hono();

app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return env.corsOrigins[0] ?? "*";
      return env.corsOrigins.includes(origin) ? origin : env.corsOrigins[0];
    },
    allowHeaders: ["Content-Type", "Authorization"],
    allowMethods: ["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    credentials: true,
  }),
);

app.get("/api/health", (c) =>
  c.json({ ok: true, service: "election-watch-backend" }),
);

app.route("/api/public", publicRoutes);
app.route("/api/admin/auth", adminAuthRoutes);
app.route("/api/admin", adminRoutes);

app.notFound((c) => c.json({ error: "Not found" }, 404));
app.onError((err, c) => {
  console.error(err);
  return c.json({ error: "Internal server error" }, 500);
});

console.log(`Election Watch API listening on http://localhost:${env.port}`);
serve({ fetch: app.fetch, port: env.port });
