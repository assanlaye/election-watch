import { Hono } from "hono";
import { getPublicAppData } from "../lib/appData.js";

export const publicRoutes = new Hono();

publicRoutes.get("/app-data", async (c) => {
  const year = c.req.query("year") ?? "2026";
  const data = await getPublicAppData(year);
  return c.json(data);
});
