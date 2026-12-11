# Privacy Policy

DeAfD runs entirely inside your browser.

- It reads the text of pages you visit only to match it against your keyword list. Page content never leaves your device.
- By default it makes no network requests and has no analytics, tracking or remote code.
- Optional: if you choose "Random animal photos (online)" as the replacement for pictures, the browser loads those photos from placedog.net, cataas.com or placebear.com. Those services can see your IP address and the picture size requested, but not the page you are on (no referrer is sent). The default replacement uses built-in drawings and stays offline.
- Your settings (keywords, mode, disabled sites) are stored with `chrome.storage.local`, only on this device (the long default lists would exceed the sync quota). The developer has no access to them.
- Permissions: `storage` (save settings), `activeTab` (show the hidden-item count and the current site in the popup). The content script runs on http/https pages to find and hide matching content.
