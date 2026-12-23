import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const [version, packageJson, lockJson, indexHtml, serviceWorker, readme] = await Promise.all([
  readFile(new URL("../VERSION", import.meta.url), "utf8"),
  readFile(new URL("../package.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("../package-lock.json", import.meta.url), "utf8").then(JSON.parse),
  readFile(new URL("../index.html", import.meta.url), "utf8"),
  readFile(new URL("../service-worker.js", import.meta.url), "utf8"),
  readFile(new URL("../README.md", import.meta.url), "utf8")
]);

const expected = "0.10.13";
assert.equal(version.trim(), expected, "VERSION must match the release");
assert.equal(packageJson.version, expected, "package.json must match the release");
assert.equal(lockJson.version, expected, "package-lock.json must match the release");
assert.equal(lockJson.packages?.[""]?.version, expected, "lockfile root package must match the release");
assert.match(indexHtml, new RegExp(`<strong>${expected.replaceAll(".", "\\.")}</strong>`), "the in-app version must match the release");
assert.match(serviceWorker, new RegExp(`hustle-fitness-shell-v${expected.replaceAll(".", "\\.")}`), "the service-worker cache must be versioned for this release");
assert.match(readme, new RegExp(`PWA v${expected.replaceAll(".", "\\.")}`), "README release heading must match");

console.log(`Release metadata tests passed (${expected}).`);
