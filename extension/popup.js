const $ = (id) => document.getElementById(id);
const t = (key, sub) => chrome.i18n.getMessage(key, sub) || key;

function localize() {
  document.documentElement.lang = chrome.i18n.getUILanguage().split("-")[0];
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
}
let settings = null;
let host = "";
const LISTS = DEAFD_LISTS;
const lines = (id) => $(id).value.split("\n").map((s) => s.trim()).filter(Boolean);

function flash(msg) {
  $("status").textContent = msg;
  setTimeout(() => ($("status").textContent = ""), 1500);
}

function save(patch, changed) {
  patch = { ...patch, ...(changed ? deafdDependencies({ ...settings, ...patch }, changed) : {}) };
  settings = { ...settings, ...patch };
  chrome.storage.local.set(patch);
  $("preset").value = activePreset(settings);
}

// One-click bundles. A preset is "active" when every one of its fields matches the current settings.
const PRESETS = {
  collapse: { target: "all", mode: "placeholder", placeholderInfo: "hover", scope: "headlines", articleOverlay: false },
  strict: { target: "all", mode: "hide", scope: "everything", articleOverlay: true },
  blur: { target: "all", mode: "blur", scope: "headlines", articleOverlay: false },
  animals: { target: "images", mode: "replace", replacePack: "animals", scope: "headlines" },
  animalPhotos: { target: "images", mode: "replace", replacePack: "online", scope: "headlines" },
  imagesOnly: { target: "images", mode: "hide", scope: "headlines" },
  textOnly: { target: "text", mode: "placeholder", placeholderInfo: "hover", scope: "headlines" }
};
const activePreset = (s) =>
  Object.keys(PRESETS).find((k) => Object.entries(PRESETS[k]).every(([f, v]) => s[f] === v)) || "custom";

function render() {
  $("preset").value = activePreset(settings);
  $("enabled").checked = settings.enabled;
  $("mode").value = settings.mode;
  $("replacePack").value = settings.replacePack;
  $("placeholderInfo").value = settings.placeholderInfo;
  $("packBox").style.display = settings.mode === "replace" ? "" : "none";
  // rows that have no effect with the current choices are greyed out
  const off = (el, flag) => {
    const row = el.closest("label.row");
    row.classList.toggle("off", flag);
    el.disabled = flag;
  };
  off($("placeholderInfo"), settings.mode !== "placeholder");
  off($("articleOverlay"), settings.target !== "all");
  $("target").value = settings.target;
  $("scope").value = settings.scope;
  $("articleOverlay").checked = settings.articleOverlay;
  $("matchAttributes").checked = settings.matchAttributes;
  for (const k of LISTS) $(k).value = settings[k].join("\n");
  $("host").textContent = host || t("this_site");
  $("siteOff").checked = settings.disabledSites.includes(host);
  $("siteOff").disabled = !host;
}

async function loadCount(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "deafd-count" });
    $("count").textContent = res.blocked ? t("count_blocked") : res.count ? t("count_some", String(res.count)) : t("count_none");
    $("revealAll").hidden = !res.count;
    $("revealAll").onclick = async () => {
      await chrome.tabs.sendMessage(tabId, { type: "deafd-reveal-all" });
      $("count").textContent = t("count_none");
      $("revealAll").hidden = true;
    };
  } catch {
    $("count").textContent = t("count_inactive");
  }
}

(async () => {
  localize();
  let stored = await chrome.storage.local.get(null);
  const mig = deafdMigrate(stored);
  if (mig.remove.length) {
    await chrome.storage.local.set(mig.set);
    await chrome.storage.local.remove(mig.remove);
    stored = await chrome.storage.local.get(null);
  }
  settings = deafdSettings(stored);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  try {
    const u = new URL(tab.url);
    host = /^https?:$/.test(u.protocol) ? u.hostname : "";
  } catch {
    host = "";
  }
  render();
  if (tab) loadCount(tab.id);

  $("preset").onchange = (e) => {
    if (PRESETS[e.target.value]) {
      save(PRESETS[e.target.value]);
      render();
    }
  };
  $("fullTab").onclick = () => chrome.runtime.openOptionsPage();
  $("enabled").onchange = (e) => save({ enabled: e.target.checked });
  $("target").onchange = (e) => {
    save({ target: e.target.value }, "target");
    render();
  };
  $("mode").onchange = (e) => {
    save({ mode: e.target.value }, "mode");
    render();
  };
  $("placeholderInfo").onchange = (e) => save({ placeholderInfo: e.target.value });
  $("replacePack").onchange = (e) => save({ replacePack: e.target.value });
  $("articleOverlay").onchange = (e) => save({ articleOverlay: e.target.checked });
  $("matchAttributes").onchange = (e) => save({ matchAttributes: e.target.checked });
  $("scope").onchange = (e) => save({ scope: e.target.value });
  $("siteOff").onchange = (e) => {
    const rest = settings.disabledSites.filter((d) => d !== host);
    save({ disabledSites: e.target.checked ? [...rest, host] : rest });
  };
  $("save").onclick = () => {
    const mine = Object.fromEntries(LISTS.map((k) => [k, lines(k)]));
    chrome.storage.local.set(Object.assign({}, ...LISTS.map((k) => deafdListPatch(k, mine[k]))));
    chrome.storage.local.remove(LISTS); // legacy full lists
    settings = { ...settings, ...mine };
    flash(t("status_saved"));
  };
  $("reset").onclick = () => {
    chrome.storage.local.remove(LISTS.flatMap((k) => [k, k + "Add", k + "Del"]));
    settings = { ...settings, ...Object.fromEntries(LISTS.map((k) => [k, DEAFD_DEFAULTS[k]])) };
    render();
    flash(t("status_reset"));
  };
})();
