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

  // Extra card selectors for specific news sites (checked against the real markup).
  const SITE_CARDS = {
    "faz.net": "[data-selector~=teaser-object]",
    "spiegel.de": "[data-target-teaser]",
    "tagesspiegel.de": "[data-bi-hook=teaser],[data-bi-hook=related-content]",
    "taz.de": ".article-teaser",
    "zeit.de": "[class*=zon-teaser]"
  };
  const siteCards = Object.entries(SITE_CARDS)
    .filter(([d]) => location.hostname === d || location.hostname.endsWith("." + d))
    .map(([, sel]) => sel);
  const CARD_ALL = siteCards.length ? CARD + "," + siteCards.join(",") : CARD;

  const OV = "data-deafd-overlay";
  const ATTR_SEL = "a[href], img, [title], [aria-label]";

  const HEADLINE_LIKE = [
    "h1", "h2", "h3", "h4", "h5", "h6", "a", "button", "summary", "figcaption",
    "[role=heading]", "[class*=title i]", "[class*=headline i]", "[class*=heading i]"
  ].join(",");

  const BLOCKS = "h1,h2,h3,h4,h5,h6,p,blockquote,figcaption";
  const NEVER = new Set(["BODY", "HTML", "MAIN", "HEAD"]);

  let settings = null;
  let matchers = [];
  let customImages = [];
  let slugMatcher = null;
  let exclMatchers = [];
  let domains = [];
  let pathRes = [];
  let overlay = null;
  let overlayHref = null;
  let dismissedHref = null;
  let lastHref = location.href;
  let lastCheck = 0;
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
  const excluded = (text) => exclMatchers.length > 0 && exclMatchers.some((re) => re.test(text));

  function slugText(path) {
    let t = path;
    try { t = decodeURIComponent(path); } catch { /* keep raw */ }
    return t.replace(/[-_/.+~=,;:%]+/g, " ").replace(/\s+/g, " ");
  }

  function normDomain(d) {
    return d.trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").replace(/[/?#].*$/, "");
  }

  const hostBlocked = (host) => domains.some((d) => host === d || host.endsWith("." + d));
  const pathBlocked = (path) => {
    let p = path;
    try { p = decodeURIComponent(path); } catch { /* keep raw */ }
    p = p.toLowerCase();
    return pathRes.some((re) => re.test(p));
  };

  function siteDisabled() {
    const host = location.hostname;
    return settings.disabledSites.some((d) => host === d || host.endsWith("." + d));
  }

  function inScope(el) {
    if (settings.scope === "everything") return true;
    return !!el.closest(HEADLINE_LIKE) || (el.textContent || "").length <= 140;
  }

  function findContainer(el) {
    let c = el.closest(CARD_ALL);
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
    const mode = settings.mode === "replace" ? "placeholder" : settings.mode;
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

  // Container for attribute-based hits: nearest card, otherwise only the element itself
  // (so an inline link or image never takes its whole paragraph with it).
  function attrContainer(el) {
    const c = el.closest(CARD_ALL);
    if (c && !NEVER.has(c.tagName) && (c.textContent || "").length <= 4000) return c;
    return el;
  }

  const MEDIA = "picture, img, video";
  const TEXT_BLOCKS = "h1,h2,h3,h4,h5,h6,p,blockquote,figcaption";

  const ORIG = ["src", "srcset", "sizes"];

  function pickReplacement(seed) {
    const pack = settings.replacePack === "custom" && customImages.length ? customImages : DEAFD_ANIMALS;
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
    return pack[Math.abs(h) % pack.length];
  }

  function restoreImg(img) {
    for (const a of ORIG) {
      const v = img.getAttribute("data-deafd-o-" + a);
      if (v === null) continue;
      if (v === "\u0000") img.removeAttribute(a);
      else img.setAttribute(a, v);
      img.removeAttribute("data-deafd-o-" + a);
    }
    img.style.removeProperty("object-fit");
  }

  function replaceImg(img) {
    const seed = img.currentSrc || img.getAttribute("src") || img.getAttribute("alt") || "x";
    for (const a of ORIG) {
      const v = img.getAttribute(a);
      img.setAttribute("data-deafd-o-" + a, v === null ? "\u0000" : v);
    }
    const pic = img.closest("picture");
    if (pic) {
      pic.querySelectorAll("source").forEach((s) => {
        if (s.hasAttribute("srcset")) {
          s.setAttribute("data-deafd-o-srcset", s.getAttribute("srcset"));
          s.removeAttribute("srcset");
        }
      });
    }
    img.removeAttribute("srcset");
    img.removeAttribute("sizes");
    img.setAttribute("src", pickReplacement(seed));
    img.style.setProperty("object-fit", "cover", "important");
    img.setAttribute(ATTR, "replace");
    img.addEventListener(
      "click",
      (e) => {
        if (img.getAttribute(ATTR) !== "replace") return;
        e.preventDefault();
        e.stopPropagation();
        restoreImg(img);
        pic && pic.querySelectorAll("source[data-deafd-o-srcset]").forEach((s) => {
          s.setAttribute("srcset", s.getAttribute("data-deafd-o-srcset"));
          s.removeAttribute("data-deafd-o-srcset");
        });
        img.removeAttribute(ATTR);
        img.setAttribute(SHOWN, "");
      },
      { capture: true }
    );
  }

  function replaceMedia(top) {
    if (top.hasAttribute(SHOWN) || top.closest(`[${ATTR}]`)) return;
    const img = top.tagName === "IMG" ? top : top.querySelector("img");
    if (img) return replaceImg(img);
    // <video>: hide it and put a picture in its place
    const r = top.getBoundingClientRect();
    const rep = document.createElement("img");
    rep.setAttribute("data-deafd-rep", "");
    rep.src = pickReplacement(top.currentSrc || top.getAttribute("poster") || "v");
    rep.style.cssText = `width:${r.width || 320}px;height:${r.height || 180}px;object-fit:cover;display:block;max-width:100%`;
    top.before(rep);
    top.setAttribute(ATTR, "hide");
  }

  // Hide only the pictures/videos inside c (or c itself if it is one). Tiny icons are left alone.
  function hideMedia(c) {
    const list = c.matches(MEDIA) ? [c] : [...c.querySelectorAll(MEDIA)];
    for (const m of list) {
      const top = m.closest("picture") || m;
      if (top.closest(`[${PH}]`)) continue;
      const r = top.getBoundingClientRect();
      if (r.width && r.width < 48) continue;
      if (settings.mode === "replace") replaceMedia(top);
      else hide(top);
    }
  }

  // Dispatch one hit according to the "block" target: all | images | text.
  // kind: "text" (keyword in a text node) or "attr" (link/image/attribute hit).
  function applyHit(el, kind) {
    const target = settings.target;
    if (target === "all") {
      const c = kind === "attr" ? attrContainer(el) : findContainer(el);
      if (c && !excluded(c.textContent || "")) hide(c);
      return;
    }
    if (target === "images") {
      let c = el.closest(CARD_ALL);
      if (!c || NEVER.has(c.tagName) || (c.textContent || "").length > 4000) c = el;
      if (excluded(c.textContent || "")) return;
      hideMedia(c);
      return;
    }
    // text only: never hide pictures or videos
    if (el.tagName === "IMG") return;
    let c;
    if (kind === "attr") {
      if (el.querySelector(MEDIA)) {
        let ts = [...el.querySelectorAll(TEXT_BLOCKS)];
        if (!ts.length) ts = [...el.querySelectorAll("span, div")].filter((t) => !t.querySelector(MEDIA) && (t.textContent || "").trim());
        for (const t of ts) if (!excluded(t.textContent || "")) hide(t);
        return;
      }
      c = el;
    } else {
      c = el.closest(BLOCKS) || el.closest("a") || el;
      if (NEVER.has(c.tagName)) return;
      if (c.querySelector(MEDIA) && c.textContent.length > 400) c = el;
    }
    if (!excluded(c.textContent || "")) hide(c);
  }

  function attrHit(el) {
    const tag = el.tagName;
    if (tag === "A") {
      const raw = el.getAttribute("href") || "";
      if (raw.startsWith("#") || /^(javascript|mailto|tel):/i.test(raw)) return null;
      let u;
      try { u = new URL(el.href); } catch { return null; }
      if (!/^https?:$/.test(u.protocol)) return null;
      if (domains.length && hostBlocked(u.hostname.toLowerCase()) && u.hostname !== location.hostname) return u.pathname;
      if (pathRes.length && pathBlocked(u.pathname)) return u.pathname;
      if (u.pathname.length > 1 && slugMatcher && slugMatcher.test(slugText(u.pathname))) return slugText(u.pathname);
    } else if (tag === "IMG") {
      const src = el.currentSrc || el.getAttribute("src") || "";
      if (src && !src.startsWith("data:") && slugMatcher) {
        try {
          const t = slugText(new URL(src, location.href).pathname);
          if (slugMatcher.test(t)) return t;
        } catch { /* ignore */ }
      }
      const alt = el.getAttribute("alt") || "";
      if (alt.length >= 3 && matches(alt)) return alt;
    }
    for (const name of ["title", "aria-label"]) {
      const v = el.getAttribute(name);
      if (v && v.length >= 3 && (settings.scope === "everything" || v.length <= 300) && matches(v)) return v;
    }
    return null;
  }

  function scanAttributes(base) {
    const list = base.matches(ATTR_SEL) ? [base] : [];
    list.push(...base.querySelectorAll(ATTR_SEL));
    for (const el of list) {
      if (el.hasAttribute(ATTR) || el.closest(`[${PH}],[${OV}]`)) continue;
      const hit = attrHit(el);
      if (hit === null) continue;
      if (excluded(hit)) continue;
      applyHit(el, "attr");
    }
  }

  function scan(root) {
    if (!root || !root.isConnected) return;
    const base = root.nodeType === Node.ELEMENT_NODE ? root : root.parentElement;
    if (!base || base.closest(`[${PH}],[${OV}]`)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        const p = n.parentElement;
        if (!p || SKIP_TAGS.has(p.tagName) || p.isContentEditable) return NodeFilter.FILTER_REJECT;
        if (n.nodeValue.length < 3 || !matches(n.nodeValue)) return NodeFilter.FILTER_REJECT;
        if (p.closest(`[${PH}],[${OV}]`)) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    const hits = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) hits.push(n.parentElement);
    for (const el of hits) {
      if (!inScope(el)) continue;
      applyHit(el, "text");
    }
    if (settings.matchAttributes || domains.length || pathRes.length) scanAttributes(base);
  }

  function ldNodes() {
    const out = [];
    const walk = (n) => {
      if (Array.isArray(n)) return n.forEach(walk);
      if (!n || typeof n !== "object") return;
      out.push(n);
      if (n["@graph"]) walk(n["@graph"]);
    };
    document.querySelectorAll('script[type="application/ld+json"]').forEach((s) => {
      try { walk(JSON.parse(s.textContent)); } catch { /* ignore bad JSON-LD */ }
    });
    return out;
  }

  const metaAll = (sel) => [...document.querySelectorAll(sel)].map((m) => m.content || "").filter(Boolean);

  // Returns a short reason string if the current page should be blocked, else null.
  function detectPage() {
    if (settings.target === "all" && hostBlocked(location.hostname.toLowerCase())) return "Site is on your block list";
    if (!settings.articleOverlay || settings.target !== "all") return null;
    const ld = ldNodes();
    const types = ld.flatMap((n) => [].concat(n["@type"] || []));
    const isArticle =
      metaAll('meta[property="og:type"]').some((t) => /article/i.test(t)) ||
      types.some((t) => /Article|Posting/i.test(String(t))) ||
      !!document.querySelector("article h1, h1[itemprop=headline], article [itemprop=headline]");
    const slug = slugText(location.pathname);
    if (pathBlocked(location.pathname)) return "URL is on your block list";
    if (!isArticle) return null;

    const titles = [
      ...[...document.querySelectorAll("h1")].slice(0, 3).map((h) => h.textContent || ""),
      ...metaAll('meta[property="og:title"], meta[name="twitter:title"]'),
      ...ld.map((n) => n.headline).filter((h) => typeof h === "string"),
      document.title
    ].filter(Boolean);
    const tags = [];
    if (settings.scope === "everything") {
      tags.push(
        ...metaAll('meta[name="keywords"], meta[name="news_keywords"], meta[property="article:tag"]'),
        ...ld.flatMap((n) => [].concat(n.keywords || [])).filter((k) => typeof k === "string")
      );
    }
    const joined = titles.join(" | ");
    if (excluded(joined)) return null;
    if (titles.some((t) => matches(t))) return "Headline matches";
    if (slugMatcher && slugMatcher.test(slug)) return "URL matches";
    if (tags.some((t) => matches(t) || (slugMatcher && slugMatcher.test(t)))) return "Tags match";
    return null;
  }

  function removeOverlay() {
    if (overlay) overlay.remove();
    overlay = null;
    overlayHref = null;
    document.documentElement.removeAttribute("data-deafd-lock");
  }

  function showOverlay(reason) {
    if (overlay && overlayHref === location.href) return;
    removeOverlay();
    if (dismissedHref === location.href) return;
    const o = document.createElement("div");
    o.setAttribute(OV, "");
    const box = document.createElement("div");
    const h = document.createElement("h2");
    h.textContent = "AfD content hidden";
    const p = document.createElement("p");
    p.textContent = reason;
    box.append(h, p);
    const row = document.createElement("div");
    const back = document.createElement("button");
    back.textContent = "Go back";
    back.addEventListener("click", () => {
      history.back();
      setTimeout(() => { if (overlay) location.href = "about:blank"; }, 400);
    });
    row.append(back);
    if (settings.mode !== "hide") {
      const show = document.createElement("button");
      show.textContent = "Show anyway";
      show.addEventListener("click", () => {
        dismissedHref = location.href;
        removeOverlay();
      });
      row.append(show);
    }
    box.append(row);
    o.append(box);
    document.documentElement.append(o);
    document.documentElement.setAttribute("data-deafd-lock", "");
    overlay = o;
    overlayHref = location.href;
  }

  function checkPage() {
    lastCheck = Date.now();
    if (location.href !== lastHref) {
      lastHref = location.href;
      removeOverlay();
    }
    const reason = detectPage();
    if (reason) showOverlay(reason);
    else removeOverlay();
  }

  function flush() {
    timer = null;
    if (location.href !== lastHref || (!overlay && Date.now() - lastCheck > 1500)) checkPage();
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
              if (!n.hasAttribute(PH) && !n.hasAttribute(OV)) queue(n);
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
    document.querySelectorAll("[data-deafd-rep]").forEach((n) => n.remove());
    document.querySelectorAll('img[data-deafd="replace"]').forEach(restoreImg);
    document.querySelectorAll("source[data-deafd-o-srcset]").forEach((src) => {
      src.setAttribute("srcset", src.getAttribute("data-deafd-o-srcset"));
      src.removeAttribute("data-deafd-o-srcset");
    });
    document.querySelectorAll(`[${ATTR}]`).forEach((n) => n.removeAttribute(ATTR));
    document.querySelectorAll(`[${SHOWN}]`).forEach((n) => n.removeAttribute(SHOWN));
    removeOverlay();
  }

  function apply() {
    stopObserver();
    reset();
    matchers = buildMatchers(settings.keywords);
    const all = settings.keywords.map((k) => k.trim()).filter(Boolean);
    slugMatcher = buildMatchers(all.map((k) => k.toLowerCase()))[0] || null;
    exclMatchers = buildMatchers(settings.exclusions);
    domains = settings.blockDomains.map(normDomain).filter(Boolean);
    pathRes = settings.blockPaths
      .map((p) => p.trim().toLowerCase())
      .filter(Boolean)
      .map((p) => new RegExp(p.split("*").map(esc).join(".*")));
    if (!settings.enabled || siteDisabled()) return;
    if (!matchers.length && !domains.length && !pathRes.length) return;
    lastHref = location.href;
    checkPage();
    scan(document.body);
    startObserver();
    setTimeout(() => { if (settings && observer) checkPage(); }, 1500);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    if (msg && msg.type === "deafd-count") {
      respond({ count: document.querySelectorAll(`[${ATTR}]`).length + (overlay ? 1 : 0), blocked: !!overlay });
    }
  });

  function load() {
    chrome.storage.local.get({ customImages: [] }, (l) => {
      customImages = l.customImages;
      chrome.storage.sync.get(DEAFD_DEFAULTS, (s) => {
        settings = s;
        if (document.body) apply();
      });
    });
  }

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "sync" || area === "local") load();
  });

  load();
})();
