import type { AuthSession } from "../lib/auth.js";

declare module "hono" {
  interface ContextVariableMap {
    session: AuthSession;
  }
}
