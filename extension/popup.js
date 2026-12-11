const $ = (id) => document.getElementById(id);
let settings = null;
let host = "";
const LISTS = ["keywords", "blockDomains", "blockPaths", "exclusions"];
const lines = (id) => $(id).value.split("\n").map((s) => s.trim()).filter(Boolean);

function flash(msg) {
  $("status").textContent = msg;
  setTimeout(() => ($("status").textContent = ""), 1500);
}

function save(patch) {
  settings = { ...settings, ...patch };
  chrome.storage.sync.set(patch);
}

const MAX_IMAGES = 12;

function downscale(file, max = 800) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = reject;
    img.src = url;
  });
}

async function refreshImgCount() {
  const { customImages = [] } = await chrome.storage.local.get({ customImages: [] });
  $("imgCount").textContent = `${customImages.length}/${MAX_IMAGES}`;
  return customImages;
}

function render() {
  $("enabled").checked = settings.enabled;
  $("mode").value = settings.mode;
  $("replacePack").value = settings.replacePack;
  $("packBox").style.display = settings.mode === "replace" ? "" : "none";
  $("target").value = settings.target;
  $("scope").value = settings.scope;
  $("articleOverlay").checked = settings.articleOverlay;
  $("matchAttributes").checked = settings.matchAttributes;
  for (const k of LISTS) $(k).value = settings[k].join("\n");
  $("host").textContent = host || "this site";
  $("siteOff").checked = settings.disabledSites.includes(host);
  $("siteOff").disabled = !host;
}

async function loadCount(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "deafd-count" });
    $("count").textContent = res.blocked ? "This page is blocked" : res.count ? `${res.count} item(s) hidden on this page` : "Nothing hidden on this page";
  } catch {
    $("count").textContent = "Not active on this page";
  }
}

(async () => {
  settings = await chrome.storage.sync.get(DEAFD_DEFAULTS);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    host = new URL(tab.url).hostname;
  } catch {
    host = "";
  }
  render();
  if (tab) loadCount(tab.id);

  $("enabled").onchange = (e) => save({ enabled: e.target.checked });
  $("target").onchange = (e) => save({ target: e.target.value });
  $("mode").onchange = (e) => {
    save({ mode: e.target.value });
    render();
  };
  $("replacePack").onchange = (e) => save({ replacePack: e.target.value });
  refreshImgCount();
  $("uploadBtn").onclick = () => $("upload").click();
  $("upload").onchange = async (e) => {
    const have = await refreshImgCount();
    const room = MAX_IMAGES - have.length;
    const added = [];
    for (const f of [...e.target.files].slice(0, Math.max(room, 0))) {
      try { added.push(await downscale(f)); } catch { /* skip unreadable file */ }
    }
    e.target.value = "";
    if (!added.length) return flash(room <= 0 ? "Limit reached" : "No valid pictures");
    await chrome.storage.local.set({ customImages: [...have, ...added] });
    save({ replacePack: "custom" });
    render();
    refreshImgCount();
    flash(`Added ${added.length}`);
  };
  $("clearImgs").onclick = async () => {
    await chrome.storage.local.set({ customImages: [] });
    refreshImgCount();
    flash("Cleared");
  };
  $("articleOverlay").onchange = (e) => save({ articleOverlay: e.target.checked });
  $("matchAttributes").onchange = (e) => save({ matchAttributes: e.target.checked });
  $("scope").onchange = (e) => save({ scope: e.target.value });
  $("siteOff").onchange = (e) => {
    const rest = settings.disabledSites.filter((d) => d !== host);
    save({ disabledSites: e.target.checked ? [...rest, host] : rest });
  };
  $("save").onclick = () => {
    save(Object.fromEntries(LISTS.map((k) => [k, lines(k)])));
    flash("Saved");
  };
  $("reset").onclick = () => {
    save(Object.fromEntries(LISTS.map((k) => [k, DEAFD_DEFAULTS[k]])));
    render();
    flash("Reset");
  };
})();
