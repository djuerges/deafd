(() => {
  "use strict";

  const ATTR = "data-deafd";
  const SHOWN = "data-deafd-shown";
  const PH = "data-deafd-placeholder";

  const SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "INPUT", "SELECT", "OPTION",
    "CODE", "PRE", "TITLE", "HEAD", "SVG", "CANVAS", "IFRAME"
  ]);

  // Elements that usually represent one "item" in a feed / list / result page.
  const CARD = [
    "article", "li", "[role=article]", "[role=listitem]",
    "[class*=teaser i]", "[class*=card i]", "[class*=story i]",
    "ytd-video-renderer", "ytd-rich-item-renderer", "ytd-compact-video-renderer",
    "ytd-grid-video-renderer", "ytd-reel-item-renderer", "ytd-comment-thread-renderer",
    "shreddit-post", "shreddit-comment", "[data-testid=tweet]", "[data-testid=cellInnerDiv]",
    "div.g", "div.MjjYud"
  ].join(",");

  const HEADLINE_LIKE = [
    "h1", "h2", "h3", "h4", "h5", "h6", "a", "button", "summary", "figcaption",
    "[role=heading]", "[class*=title i]", "[class*=headline i]", "[class*=heading i]"
  ].join(",");

  const BLOCKS = "h1,h2,h3,h4,h5,h6,p,blockquote,figcaption";
  const NEVER = new Set(["BODY", "HTML", "MAIN", "HEAD"]);

  let settings = null;
  let matchers = [];
  let observer = null;
  let pending = new Set();
  let timer = null;

  const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  function buildMatchers(keywords) {
    const sensitive = [];
    const insensitive = [];
    for (const raw of keywords) {
      const k = raw.trim();
      if (!k) continue;
      (/[A-ZÄÖÜ]/.test(k.slice(1)) ? sensitive : insensitive).push(esc(k));
    }
    const make = (list, flags) =>
      list.length
        ? new RegExp(`(?<![\\p{L}\\p{N}])(?:${list.join("|")})(?:s|’s|'s)?(?![\\p{L}\\p{N}])`, flags)
        : null;
    return [make(sensitive, "u"), make(insensitive, "iu")].filter(Boolean);
  }

  const matches = (text) => matchers.some((re) => re.test(text));

  function siteDisabled() {
    const host = location.hostname;
    return settings.disabledSites.some((d) => host === d || host.endsWith("." + d));
  }

  function inScope(el) {
    if (settings.scope === "everything") return true;
    return !!el.closest(HEADLINE_LIKE) || (el.textContent || "").length <= 140;
  }

  function findContainer(el) {
    let c = el.closest(CARD);
    if (c && !NEVER.has(c.tagName) && (c.textContent || "").length <= 4000) return c;
    c = el.closest(BLOCKS) || el.closest("a") || el;
    return NEVER.has(c.tagName) ? null : c;
  }

  function reveal(el, ph) {
    el.removeAttribute(ATTR);
    el.setAttribute(SHOWN, "");
    if (ph) ph.remove();
  }

  function hide(el) {
    if (el.hasAttribute(SHOWN) || el.closest(`[${ATTR}]`)) return;
    const mode = settings.mode;
    el.setAttribute(ATTR, mode);
    if (mode === "placeholder") {
      const ph = document.createElement("div");
      ph.setAttribute(PH, "");
      ph.textContent = "AfD content hidden · click to show";
      ph.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        reveal(el, ph);
      });
      el.before(ph);
    } else if (mode === "blur") {
      el.addEventListener(
        "click",
        (e) => {
          if (el.getAttribute(ATTR) !== "blur") return;
          e.preventDefault();
          e.stopPropagation();
          reveal(el, null);
        },
        { capture: true }
      );
    }
  }

  function scan(root) {
    if (!root || !root.isConnected) return;
    const base = root.nodeType === Node.ELEMENT_NODE ? root : root.parentElement;
    if (!base || base.closest(`[${PH}]`)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || SKIP_TAGS.has(p.tagName) || p.isContentEditable) return NodeFilter.FILTER_REJECT;
        if (n.nodeValue.length < 3 || !matches(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (p.closest(`[${PH}]`)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const hits = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) hits.push(n.parentElement);
    for (const el of hits) {
      if (!inScope(el)) continue;
      const c = findContainer(el);
      if (c) hide(c);
    }
  }

  function flush() {
    timer = null;
    const roots = [...pending];
    pending = new Set();
    for (const r of roots) scan(r);
  }

  function queue(node) {
    pending.add(node);
    if (!timer) timer = setTimeout(flush, 250);
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver((muts) => {
      for (const m of muts) {
        if (m.type === "characterData") {
          if (m.target.parentElement) queue(m.target.parentElement);
        } else {
          for (const n of m.addedNodes) {
            if (n.nodeType === Node.ELEMENT_NODE) {
              if (!n.hasAttribute(PH)) queue(n);
            } else if (n.nodeType === Node.TEXT_NODE && n.parentElement) {
              queue(n.parentElement);
            }
          }
        }
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }

  function stopObserver() {
    if (observer) observer.disconnect();
    observer = null;
    pending.clear();
    clearTimeout(timer);
    timer = null;
  }

  function reset() {
    document.querySelectorAll(`[${PH}]`).forEach((n) => n.remove());
    document.querySelectorAll(`[${ATTR}]`).forEach((n) => n.removeAttribute(ATTR));
    document.querySelectorAll(`[${SHOWN}]`).forEach((n) => n.removeAttribute(SHOWN));
  }

  function apply() {
    stopObserver();
    reset();
    matchers = buildMatchers(settings.keywords);
    if (!settings.enabled || siteDisabled() || !matchers.length) return;
    scan(document.body);
    startObserver();
  }

  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    if (msg && msg.type === "deafd-count") {
      respond({ count: document.querySelectorAll(`[${ATTR}]`).length });
    }
  });

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area !== "sync") return;
    chrome.storage.sync.get(DEAFD_DEFAULTS, (s) => {
      settings = s;
      apply();
    });
  });

  chrome.storage.sync.get(DEAFD_DEFAULTS, (s) => {
    settings = s;
    if (document.body) apply();
  });
})();
