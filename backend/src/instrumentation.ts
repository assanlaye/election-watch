export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertRuntimeSecurityEnv } = await import("./lib/env");
    assertRuntimeSecurityEnv();
  }
}
