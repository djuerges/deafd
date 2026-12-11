// One-time helper: turns a Google OAuth "Desktop app" client into a refresh token for the
// Chrome Web Store API. Nothing is stored; copy the printed value into your shell yourself.
//   CWS_CLIENT_ID=... CWS_CLIENT_SECRET=... node scripts/cws-token.js
const http = require("http");

const PORT = 8818;
const REDIRECT = `http://localhost:${PORT}`;
const SCOPE = "https://www.googleapis.com/auth/chromewebstore";

function authUrl(clientId) {
  return "https://accounts.google.com/o/oauth2/v2/auth?" + new URLSearchParams({
    client_id: clientId, redirect_uri: REDIRECT, response_type: "code", scope: SCOPE, access_type: "offline", prompt: "consent",
  });
}

module.exports = { authUrl, SCOPE };

if (require.main === module) {
  const { CWS_CLIENT_ID: id, CWS_CLIENT_SECRET: secret } = process.env;
  if (!id || !secret) { console.error("set CWS_CLIENT_ID and CWS_CLIENT_SECRET first"); process.exit(1); }
  const server = http.createServer(async (req, res) => {
    const code = new URL(req.url, REDIRECT).searchParams.get("code");
    if (!code) { res.end("waiting for the Google redirect ..."); return; }
    res.end("Done. You can close this tab and look at the terminal.");
    const tok = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ code, client_id: id, client_secret: secret, redirect_uri: REDIRECT, grant_type: "authorization_code" }),
    }).then((r) => r.json());
    console.log(tok.refresh_token ? `\nexport CWS_REFRESH_TOKEN='${tok.refresh_token}'\n` : `no refresh token: ${JSON.stringify(tok)}`);
    server.close();
  });
  server.listen(PORT, () => console.log(`Open this URL in your browser and allow access:\n\n${authUrl(id)}\n`));
}
