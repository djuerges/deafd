const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("crypto");
const { chrome, firefox, safari, amoJwt } = require("../../scripts/publish");

test("dry runs describe the calls and need no credentials", async () => {
  assert.deepEqual((await chrome({ dry: true, publish: true })).map((c) => c.name), ["upload", "publish"]);
  assert.deepEqual((await chrome({ dry: true })).map((c) => c.name), ["upload"]);
  assert.equal((await firefox({ dry: true })).length, 2);
  assert.equal(safari({ dry: true })[0][0], "xcodebuild");
});

test("missing credentials fail with the variable names, not the values", async () => {
  const keep = { ...process.env };
  for (const k of Object.keys(process.env)) if (/^(CWS|AMO)_/.test(k)) delete process.env[k];
  await assert.rejects(chrome(), /CWS_CLIENT_ID/);
  await assert.rejects(firefox(), /AMO_JWT_ISSUER/);
  Object.assign(process.env, keep);
});

test("AMO JWT is HS256, short-lived and verifiable with the secret", () => {
  const t = amoJwt("user:1:2", "s3cret", 1000);
  const [h, b, s] = t.split(".");
  assert.equal(JSON.parse(Buffer.from(h, "base64url")).alg, "HS256");
  const body = JSON.parse(Buffer.from(b, "base64url"));
  assert.equal(body.iss, "user:1:2");
  assert.equal(body.exp - body.iat, 60);
  assert.equal(s, crypto.createHmac("sha256", "s3cret").update(`${h}.${b}`).digest("base64url"));
});
