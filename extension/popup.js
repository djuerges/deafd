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

function render() {
  $("enabled").checked = settings.enabled;
  $("mode").value = settings.mode;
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
  $("mode").onchange = (e) => save({ mode: e.target.value });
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
