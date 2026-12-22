import { spawn, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { setTimeout as delay } from "node:timers/promises";

const require = createRequire(import.meta.url);
const environment = {
  ...process.env,
  NEXT_PUBLIC_SUPABASE_URL: " ",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: " ",
  SUPABASE_SERVICE_ROLE_KEY: " ",
  NEXT_PUBLIC_AVVI_PROTECTED_DATABASE: "false",
  AVVI_LOCAL_HISTORICAL_PREVIEW: "false",
  AVVI_SESSION_SECRET: "isolated-professional-commission-test-session",
  NEXT_TELEMETRY_DISABLED: "1"
};
delete environment.VERCEL;

const windows = process.platform === "win32";
const server = spawn(process.execPath, [
  require.resolve("next/dist/bin/next"), "dev", "--webpack", "--hostname", "127.0.0.1", "--port", "0"
], { env: environment, detached: !windows, windowsHide: true, stdio: ["ignore", "pipe", "pipe"] });

let logs = "";
let launchError;
server.on("error", error => { launchError = error; });
for (const stream of [server.stdout, server.stderr]) {
  stream.on("data", chunk => { logs = (logs + chunk).slice(-12000); });
}

async function waitForPreview() {
  const deadline = Date.now() + 90000;
  while (Date.now() < deadline && server.exitCode === null) {
    if (launchError) throw launchError;
    const origin = logs.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0];
    if (origin) {
      try {
        if ((await fetch(origin, { signal: AbortSignal.timeout(15000) })).ok) return origin;
      } catch {
        // The initial page can still be compiling.
      }
    }
    await delay(250);
  }
  throw new Error("A prévia isolada de comissão não iniciou.\n" + logs);
}

try {
  const origin = await waitForPreview();
  const result = spawn(process.execPath, ["tests/professional-commission-ui.mjs"], {
    env: { ...environment, AVVI_TEST_URL: origin }, windowsHide: true, stdio: "inherit"
  });
  process.exitCode = await new Promise((resolve, reject) => {
    result.once("error", reject);
    result.once("exit", code => resolve(code ?? 1));
  });
} finally {
  if (server.pid && server.exitCode === null) {
    if (windows) {
      spawnSync("taskkill", ["/pid", String(server.pid), "/T", "/F"], {
        windowsHide: true, stdio: "ignore", timeout: 5000
      });
      server.kill();
    } else {
      try {
        process.kill(-server.pid, "SIGTERM");
      } catch (error) {
        if (error.code !== "ESRCH") throw error;
      }
    }
  }
  server.stdout.destroy();
  server.stderr.destroy();
  server.unref();
}
