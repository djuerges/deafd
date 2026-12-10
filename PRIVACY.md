# Privacy Policy

DeAfD runs entirely inside your browser.

- It reads the text of pages you visit only to match it against your keyword list. Page content never leaves your device.
- It makes no network requests and has no analytics, tracking or remote code.
- Your settings (keywords, mode, disabled sites) are stored with `chrome.storage.sync`, which Chrome may sync across your own signed-in browsers. The developer has no access to them.
- Permissions: `storage` (save settings), `activeTab` (show the hidden-item count and the current site in the popup). The content script runs on http/https pages to find and hide matching content.
