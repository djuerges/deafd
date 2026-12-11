// Runs once per install/update: moves settings from the old chrome.storage.sync location to
// chrome.storage.local and converts legacy full lists to the delta format (see defaults.js).
importScripts("defaults.js");

chrome.runtime.onInstalled.addListener(async () => {
  const sync = await chrome.storage.sync.get(null);
  const local = await chrome.storage.local.get(null);
  if (Object.keys(sync).length) {
    // local wins where both exist
    await chrome.storage.local.set({ ...sync, ...local });
    await chrome.storage.sync.clear();
  }
  const mig = deafdMigrate(await chrome.storage.local.get(null));
  if (mig.remove.length) {
    await chrome.storage.local.set(mig.set);
    await chrome.storage.local.remove(mig.remove);
  }
});
