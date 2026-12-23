import assert from "node:assert/strict";
import { spawn } from "node:child_process";

const port = 45000 + (process.pid % 10000);
const child = spawn(process.execPath, ["scripts/serve.mjs"], {
  env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
  stdio: ["ignore", "pipe", "pipe"]
});
let output = "";
child.stdout.on("data", chunk => { output += chunk.toString(); });
child.stderr.on("data", chunk => { output += chunk.toString(); });
const base = `http://127.0.0.1:${port}`;

try {
  let ready = false;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    try {
      const response = await fetch(`${base}/index.html`);
      if (response.ok) { ready = true; break; }
    } catch {}
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.equal(ready, true, `local server failed to start: ${output}`);

  const app = await fetch(`${base}/index.html`);
  assert.equal(app.status, 200);
  assert.equal(app.headers.get("x-content-type-options"), "nosniff");
  assert.match(await app.text(), /Hustle Fitness/);

  for (const path of ["/.env", "/.gitignore", "/.github/workflows/deploy.yml"]) {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, 403, `${path} must be denied`);
  }
  const json = await fetch(`${base}/data/exercises.json`);
  assert.equal(json.status, 200, "public exercise data must remain accessible");
  const post = await fetch(`${base}/index.html`, { method: "POST" });
  assert.equal(post.status, 405, "non-read requests must be rejected");
  assert.match(output, new RegExp(`127\\.0\\.0\\.1:${port}`), "server binds to loopback by default");
} finally {
  child.kill("SIGTERM");
  await new Promise(resolve => child.once("exit", resolve));
}

console.log("Development-server security tests passed.");
