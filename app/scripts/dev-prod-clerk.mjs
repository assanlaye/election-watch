/**
 * Run Expo web behind HTTPS on port 443 at local.electionwatch.live
 * so Clerk production (pk_live_) origin checks pass.
 *
 * Official Clerk approach: subdomain of electionwatch.live + HTTPS :443.
 * https://clerk.com/docs/guides/development/troubleshooting/using-production-keys-in-development
 */
import { spawn } from "node:child_process";
import { createServer } from "node:https";
import { readFileSync, existsSync } from "node:fs";
import { request as httpRequest } from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, "..");
const cert = path.join(root, "certs", "local.electionwatch.live.pem");
const key = path.join(root, "certs", "local.electionwatch.live-key.pem");
const TARGET = Number(process.env.EXPO_WEB_PORT || 8081);
const HOST = "local.electionwatch.live";

if (!existsSync(cert) || !existsSync(key)) {
  console.error("Missing TLS certs. Run: npm run clerk:local-cert");
  process.exit(1);
}

const tls = {
  cert: readFileSync(cert),
  key: readFileSync(key),
};

function proxy(req, res) {
  const opts = {
    hostname: "127.0.0.1",
    port: TARGET,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: `127.0.0.1:${TARGET}` },
  };
  const upstream = httpRequest(opts, (up) => {
    res.writeHead(up.statusCode || 502, up.headers);
    up.pipe(res);
  });
  upstream.on("error", (err) => {
    res.writeHead(502, { "Content-Type": "text/plain" });
    res.end(`Expo not ready on :${TARGET}\n${err.message}`);
  });
  req.pipe(upstream);
}

const server = createServer(tls, proxy);
server.on("upgrade", (req, socket, head) => {
  const opts = {
    hostname: "127.0.0.1",
    port: TARGET,
    path: req.url,
    method: req.method,
    headers: { ...req.headers, host: `127.0.0.1:${TARGET}` },
  };
  const upstream = httpRequest(opts);
  upstream.on("upgrade", (upRes, upSocket, upHead) => {
    socket.write(
      `HTTP/1.1 101 Switching Protocols\r\n` +
        Object.entries(upRes.headers)
          .map(([k, v]) => `${k}: ${v}`)
          .join("\r\n") +
        "\r\n\r\n",
    );
    if (upHead?.length) socket.write(upHead);
    upSocket.pipe(socket);
    socket.pipe(upSocket);
  });
  upstream.on("error", () => socket.destroy());
  upstream.end();
});

server.listen(443, "0.0.0.0", () => {
  console.log(`\n  Clerk production local URL:\n  https://${HOST}/\n`);
  console.log(`  Proxy :443 → Expo :${TARGET}`);
  console.log("  Accept the self-signed cert warning in the browser once.\n");
});

server.on("error", (err) => {
  if (err.code === "EACCES") {
    console.error(
      "Port 443 needs Administrator. Re-run this terminal as Admin, or:\n  Start-Process powershell -Verb RunAs",
    );
  } else if (err.code === "EADDRINUSE") {
    console.error("Port 443 is in use. Stop the other process and retry.");
  } else {
    console.error(err);
  }
  process.exit(1);
});

const expo = spawn(
  "npx",
  ["expo", "start", "--web", "--port", String(TARGET)],
  {
    cwd: root,
    stdio: "inherit",
    shell: true,
    env: {
      ...process.env,
      // Helps some tooling; browser still uses https://local.electionwatch.live
      EXPO_DEV_SERVER_ORIGIN: `https://${HOST}`,
    },
  },
);

expo.on("exit", (code) => {
  server.close();
  process.exit(code ?? 0);
});

process.on("SIGINT", () => {
  expo.kill("SIGINT");
  server.close();
  process.exit(0);
});
