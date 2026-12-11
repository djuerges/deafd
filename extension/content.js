(() => {
  "use strict";

  const t = (key, sub) => (chrome.i18n && chrome.i18n.getMessage(key, sub)) || key;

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
  const POP = "data-deafd-pop";
  const TAG = "data-deafd-tag";
  const SKIP = `[${PH}],[${OV}],[${POP}],[${TAG}]`;
  const ATTR_SEL = "a[href], img, [title], [aria-label]";

  const HEADLINE_LIKE = [
    "h1", "h2", "h3", "h4", "h5", "h6", "a", "button", "summary", "figcaption",
    "[role=heading]", "[class*=title i]", "[class*=headline i]", "[class*=heading i]"
  ].join(",");

  const BLOCKS = "h1,h2,h3,h4,h5,h6,p,blockquote,figcaption";
  const NEVER = new Set(["BODY", "HTML", "MAIN", "HEAD"]);

  let settings = null;
  let matchers = [];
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
    if (el.closest(HEADLINE_LIKE)) return true;
    const len = (el.textContent || "").length;
    if (len <= 140) return true;
    // teaser summaries ("Der AfD-Regierungschef nutzt seine erste ...") belong to the card's
    // headline: a short text block inside a small card counts, article bodies do not
    if (len <= 450) {
      const card = el.closest(CARD_ALL);
      if (card && !NEVER.has(card.tagName) && (card.textContent || "").length <= 1500) return true;
    }
    return false;
  }

  // Generic card detector for sites without card markup we know: an ancestor that is one of
  // several siblings with the same tag and class (carousel slides, grid cells) and holds a link.
  function repeatedCard(el) {
    let c = el;
    for (let i = 0; i < 8 && c && !NEVER.has(c.tagName); i++, c = c.parentElement) {
      const p = c.parentElement;
      if (!p || !c.className || typeof c.className !== "string") continue;
      let same = 0;
      for (const s of p.children) if (s.tagName === c.tagName && s.className === c.className) same++;
      if (same < 2) continue;
      const len = (c.textContent || "").length;
      if (len >= 20 && len <= 3000 && (c.matches("a[href]") || c.querySelector("a[href]"))) return c;
    }
    return null;
  }

  // "[class*=teaser]" also matches BEM parts of a card (zon-teaser__title, card__body ...).
  // Starting from such a part, climb to the card itself.
  const FUZZY = /teaser|card|story/i;
  function cardOf(el) {
    let c = el.closest(CARD_ALL);
    while (c && c.parentElement && !c.matches("article,li,[role=article],[role=listitem]")) {
      const cls = [...c.classList].filter((k) => FUZZY.test(k));
      if (!cls.length || !cls.every((k) => k.includes("__"))) break;
      const up = c.parentElement.closest(CARD_ALL);
      if (!up || NEVER.has(up.tagName) || (up.textContent || "").length > 4000) break;
      c = up;
    }
    // a fuzzy match inside a real <article> (taz: a.teaser-link inside article.article-teaser):
    // the article is the card
    if (c && !c.matches("article,[role=article]")) {
      const a = c.parentElement && c.parentElement.closest("article,[role=article]");
      if (a && !NEVER.has(a.tagName) && (a.textContent || "").length <= 4000) c = a;
    }
    return c;
  }

  function findContainer(el) {
    let c = cardOf(el);
    if (c && !NEVER.has(c.tagName) && (c.textContent || "").length <= 4000) return c;
    const rep = repeatedCard(el);
    if (rep) return rep;
    c = el.closest(BLOCKS) || el.closest("a") || el;
    return NEVER.has(c.tagName) ? null : c;
  }

  function reveal(el, ph) {
    el.removeAttribute(ATTR);
    el.setAttribute(SHOWN, "");
    if (ph) ph.remove();
  }

  // Best-effort headline of a hidden element, shown in the placeholder.
  // The element that triggered the current hit; the placeholder shows *its* headline, not
  // the first heading of the container (which can be a generic one like Google's "Web results").
  let lastHit = null;

  function headlineOf(el) {
    if (el.matches(MEDIA)) return el.getAttribute("alt") || t("ph_image");
    if (lastHit && el !== lastHit && el.contains(lastHit)) {
      let h = lastHit.closest(HEADLINE_LIKE);
      // a teaser link wraps heading + summary: take the heading, not the glued-together text
      const inner = h && h.querySelector("h1,h2,h3,h4,h5,h6");
      if (inner) h = inner;
      const src = h && el.contains(h) ? h : lastHit;
      const txt = (src.textContent || "").replace(/\s+/g, " ").trim();
      if (txt.length >= 3) return txt.length > 140 ? txt.slice(0, 140) + "…" : txt;
    }
    const h = el.matches("h1,h2,h3,h4,h5,h6")
      ? el
      : el.querySelector("h1,h2,h3,h4,h5,h6,[class*=headline i],[class*=title i]");
    let t = ((h || el).textContent || "").replace(/\s+/g, " ").trim();
    if (!h && t.length > 140) t = t.slice(0, 140) + "…";
    return t.slice(0, 220);
  }

  function makePlaceholder(el) {
    const raw = settings.placeholderInfo;
    const info = raw === "hover" || raw === "headline" || raw === "label" ? raw : raw === "minimal" ? "label" : "hover";
    const ph = document.createElement("div");
    ph.setAttribute(PH, info);
    ph.setAttribute("role", "button");
    ph.setAttribute("tabindex", "0");
    // Small or inline things (a name inside a sentence, a table cell link) get an icon-only chip.
    const r = el.getBoundingClientRect();
    const small = r.width > 0 && r.width < 200 && (el.textContent || "").length < 50;
    if (getComputedStyle(el).display.startsWith("inline") || small) ph.setAttribute("data-inline", "");
    const part = (cls, text) => {
      const s = document.createElement("span");
      s.className = cls;
      s.textContent = text;
      return s;
    };
    ph.append(part("deafd-ico", ""), part("deafd-label", t(info === "hover" ? "ph_label_hover" : "ph_label")));
    const head = headlineOf(el);
    if (info === "headline") ph.append(part("deafd-peek", head));
    if (info === "headline") ph.append(part("deafd-act", t("ph_show")));
    if (info === "hover") {
      // the preview lives in one shared floating popover: no reflow, may wrap over several lines
      ph.addEventListener("mouseenter", () => showPop(ph));
      ph.addEventListener("focus", () => showPop(ph));
      ph.addEventListener("mouseleave", hidePop);
      ph.addEventListener("blur", hidePop);
    }
    ph._els = [el];
    ph._heads = [head];
    return ph;
  }

  // ---- shared hover preview ------------------------------------------------------------
  let pop = null;

  function hidePop() {
    if (pop) pop.style.setProperty("display", "none", "important");
  }

  function showPop(ph) {
    if (!ph._heads) return;
    const heads = ph._heads.filter(Boolean).slice(0, 6);
    if (!heads.length) return;
    if (!pop) {
      pop = document.createElement("div");
      pop.setAttribute(POP, "");
      document.documentElement.append(pop);
    }
    pop.textContent = "";
    for (const h of heads) {
      const line = document.createElement("div");
      line.textContent = h.length > 180 ? h.slice(0, 180) + "…" : h;
      pop.append(line);
    }
    if (ph._heads.length > heads.length) {
      const more = document.createElement("div");
      more.textContent = "…";
      pop.append(more);
    }
    const hint = document.createElement("div");
    hint.setAttribute("data-deafd-pop-hint", "");
    hint.textContent = t("ph_click");
    pop.append(hint);
    pop.style.setProperty("visibility", "hidden", "important");
    pop.style.setProperty("display", "block", "important");
    const r = ph.getBoundingClientRect();
    const w = pop.offsetWidth;
    const h = pop.offsetHeight;
    const margin = 8;
    let left = Math.min(Math.max(margin, r.left), window.innerWidth - w - margin);
    let top = r.bottom + 6;
    if (top + h > window.innerHeight - margin) top = Math.max(margin, r.top - h - 6);
    pop.style.setProperty("left", `${Math.round(left)}px`, "important");
    pop.style.setProperty("top", `${Math.round(top)}px`, "important");
    pop.style.setProperty("visibility", "visible", "important");
  }

  // Parents that got a new placeholder; neighbouring bars are merged into one ("3 items hidden").
  const dirty = new Set();

  function mergeInto(first, other) {
    first._els.push(...other._els);
    // the same story is often teased twice on one page: list and count it once
    for (const h of other._heads) if (!h || !first._heads.includes(h)) first._heads.push(h);
    other.remove();
    const n = first._heads.length;
    first.querySelector(".deafd-label").textContent = t(first.getAttribute(PH) === "hover" ? "ph_label_hover_n" : "ph_label_n", String(n));
    const peek = first.querySelector(".deafd-peek");
    if (peek) {
      const all = first._heads.filter(Boolean).join(" · ");
      peek.textContent = all.length > 220 ? all.slice(0, 220) + "…" : all;
    }
  }

  // True when nothing a reader could see (text, pictures) sits between bar a and the later bar b
  // in document order: thin dividers and empty wrappers do not count.
  const MEDIA_TAGS = new Set(["IMG", "PICTURE", "VIDEO", "IFRAME", "CANVAS"]);
  function onlyGapsBetween(a, b) {
    const next = (n, skipKids) => {
      if (!skipKids && n.firstChild) return n.firstChild;
      for (; n; n = n.parentNode) if (n.nextSibling) return n.nextSibling;
      return null;
    };
    let node = next(a, true);
    for (let i = 0; node && i < 400; i++) {
      if (node === b) return true;
      if (node.nodeType === 3) {
        if (node.nodeValue.trim()) return false;
        node = next(node, false);
      } else if (node.nodeType === 1) {
        if (node.hasAttribute(PH) || node.hasAttribute(ATTR) || node.hasAttribute(TAG) || node.tagName === "SCRIPT" || node.tagName === "STYLE") node = next(node, true);
        else if (MEDIA_TAGS.has(node.tagName)) return false;
        else node = next(node, false);
      } else node = next(node, false);
    }
    return false;
  }

  // Bars that sit in different wrappers but belong to one block (a topic list whose rows are all
  // hits) become one bar. Anything visible between two bars keeps them apart.
  const BLOCK_BOUNDARY = "section, ul, ol, main, aside, header, footer, form, table";
  function mergeAcross() {
    let cur = null;
    for (const b of document.querySelectorAll(`[${PH}]`)) {
      if (!b._els || b.hasAttribute("data-cell")) { cur = null; continue; }
      if (cur && cur.isConnected && cur.closest(BLOCK_BOUNDARY) === b.closest(BLOCK_BOUNDARY) && onlyGapsBetween(cur, b)) mergeInto(cur, b);
      else cur = b;
    }
  }

  let mergeAcrossPending = false;
  function coalesce() {
    mergeAcrossPending = dirty.size > 0;
    for (const parent of dirty) {
      if (!parent.isConnected) continue;
      let cur = null;
      for (const child of [...parent.children]) {
        if (child.hasAttribute(PH) && child._els) {
          // bars standing in for grid / flex cells keep their own cell
          if (cur && !child.hasAttribute("data-cell") && !cur.hasAttribute("data-cell")) mergeInto(cur, child);
          else cur = child;
        } else if (!child.hasAttribute(ATTR)) {
          cur = null; // a visible element ends the group
        }
      }
    }
    dirty.clear();
    if (mergeAcrossPending) mergeAcross();
  }

  // If el is the only thing inside its wrapper(s), hide the outermost such wrapper instead, so
  // empty shells (with their own margins, padding or fixed heights) do not leave gaps behind.
  // Never climb into lists/sections or anything that looks like a feed container: it may get
  // more children later (infinite scroll) and must not be hidden as a whole.
  const NO_PROMOTE_TAG = /^(UL|OL|LI|DL|TABLE|TBODY|THEAD|TR|TD|SECTION|ARTICLE|MAIN|NAV|ASIDE|FORM|HEADER|FOOTER)$/;
  const NO_PROMOTE_NAME = /feed|list|stream|result|container|content|main|grid|wrap|app|root|page|body|layout|column/i;

  function promote(el) {
    if (el.matches(MEDIA)) return el;
    const text = (el.textContent || "").trim();
    for (let i = 0; i < 3; i++) {
      const p = el.parentElement;
      if (!p || NEVER.has(p.tagName) || NO_PROMOTE_TAG.test(p.tagName) || p.children.length !== 1) break;
      if (p.getAttribute("role") || NO_PROMOTE_NAME.test(`${p.id} ${typeof p.className === "string" ? p.className : ""}`)) break;
      if ((p.textContent || "").trim() !== text) break;
      if (p.hasAttribute(SHOWN) || p.hasAttribute(PH)) break;
      el = p;
    }
    return el;
  }

  // A teaser that is one cell of a grid / flex row next to other items: its bar takes over the
  // whole cell width (and grid position) so the neighbours stay exactly where they were.
  function cellOf(el) {
    const parent = el.parentElement;
    if (!parent) return null;
    const pcs = getComputedStyle(parent);
    const r = el.getBoundingClientRect();
    if (r.width < 200) return null;
    const grid = pcs.display === "grid" || pcs.display === "inline-grid";
    const row = (pcs.display === "flex" || pcs.display === "inline-flex") && pcs.flexDirection.startsWith("row");
    if (!grid && !row) return null;
    const others = [...parent.children].filter((c) => c !== el && !c.hasAttribute(PH) && c.getBoundingClientRect().width > 0);
    if (!others.length) return null;
    const cs = getComputedStyle(el);
    return { grid, width: r.width, pl: cs.paddingLeft, pr: cs.paddingRight, col: `${cs.gridColumnStart} / ${cs.gridColumnEnd}`, rowPos: `${cs.gridRowStart} / ${cs.gridRowEnd}` };
  }

  function applyCell(ph, c) {
    ph.setAttribute("data-cell", c.grid ? "grid" : "flex");
    // keep the card's own inner gutter so the bar lines up with the neighbouring text
    ph.style.setProperty("margin-left", c.pl, "important");
    ph.style.setProperty("margin-right", c.pr, "important");
    if (c.grid) {
      ph.style.setProperty("grid-column", c.col, "important");
      ph.style.setProperty("grid-row", c.rowPos, "important");
    } else {
      const w = Math.round(c.width - (parseFloat(c.pl) || 0) - (parseFloat(c.pr) || 0));
      ph.style.setProperty("width", `${w}px`, "important");
      ph.style.setProperty("flex", `0 0 ${w}px`, "important");
    }
  }

  function hide(el) {
    if (el.hasAttribute(SHOWN) || el.closest(`[${ATTR}]`)) return;
    el = promote(el);
    const mode = settings.mode === "replace" ? "placeholder" : settings.mode;
    const cell = mode === "placeholder" ? cellOf(el) : null; // measure before it is hidden
    el.setAttribute(ATTR, mode);
    if (mode === "placeholder") {
      const ph = makePlaceholder(el);
      if (cell && !ph.hasAttribute("data-inline")) applyCell(ph, cell);
      const revealAll = () => {
        hidePop();
        for (const e of ph._els) reveal(e, null);
        ph.remove();
      };
      ph.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        revealAll();
      });
      ph.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          revealAll();
        }
      });
      el.before(ph);
      if (el.parentElement) dirty.add(el.parentElement);
    } else if (mode === "blur") {
      el.addEventListener(
        "click",
        (e) => {
          if (el.getAttribute(ATTR) !== "blur") return;
          e.preventDefault();
          e.stopPropagation();
          reveal(el, null);
          tag.remove();
        },
        { capture: true }
      );
      // blurred content can be unrecognisable: a centred label (sibling, so the blur does not touch it)
      const tag = document.createElement("div");
      tag.setAttribute(TAG, "");
      const pill = document.createElement("span");
      pill.textContent = t("blur_tag");
      tag.append(pill);
      const place = () => {
        if (!tag.isConnected) return;
        tag.style.cssText = `left:${el.offsetLeft}px !important;top:${el.offsetTop}px !important;width:${el.offsetWidth}px !important;height:${el.offsetHeight}px !important;`;
      };
      el.after(tag);
      place();
      if (window.ResizeObserver) { tag._ro = new ResizeObserver(() => { if (el.getAttribute(ATTR) !== "blur") tag.remove(); else place(); }); tag._ro.observe(el); }
    }
  }

  // Container for attribute-based hits: nearest card, otherwise only the element itself
  // (so an inline link or image never takes its whole paragraph with it).
  function attrContainer(el) {
    const c = cardOf(el);
    if (c && !NEVER.has(c.tagName) && (c.textContent || "").length <= 4000) return c;
    // teaser links (wrapping a heading or picture) belong to their card; inline prose links do not
    if (el.tagName === "A" && el.querySelector("h1,h2,h3,h4,img,picture")) return repeatedCard(el) || el;
    return el;
  }

  const MEDIA = "picture, img, video, iframe, canvas";
  const TEXT_BLOCKS = "h1,h2,h3,h4,h5,h6,p,blockquote,figcaption";

  const ORIG = ["src", "srcset", "sizes"];

  const hashOf = (seed) => {
    let h = 0;
    for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
    return Math.abs(h);
  };

  const localReplacement = (seed) => DEAFD_ANIMALS[hashOf(seed) % DEAFD_ANIMALS.length];

  // Random animal photos from free placeholder services (opt-in, see PRIVACY.md).
  const ONLINE = [
    (w, h, n) => `https://placedog.net/${w}/${h}?id=${(n % 200) + 1}`,
    (w, h, n) => `https://cataas.com/cat?width=${w}&height=${h}&s=${n}`,
    (w, h, n) => `https://placebear.com/${w + (n % 7)}/${h + (n % 5)}`
  ];

  const sizeOf = (el) => {
    const r = el.getBoundingClientRect();
    const clamp = (v, d) => Math.min(1200, Math.max(100, Math.round((v || d) / 10) * 10));
    return [clamp(r.width, 400), clamp(r.height, 300)];
  };

  function pickReplacement(seed, el) {
    if (settings.replacePack !== "online") return localReplacement(seed);
    const n = hashOf(seed);
    const [w, h] = sizeOf(el);
    return ONLINE[n % ONLINE.length](w, h, n);
  }

  // Remote picture failed (offline, blocked by the page's CSP, service down): use the built-in drawing.
  function withFallback(img, seed) {
    img.referrerPolicy = "no-referrer";
    img.addEventListener(
      "error",
      () => {
        if (img.getAttribute(ATTR) === "replace" || img.hasAttribute("data-deafd-rep")) img.src = localReplacement(seed);
      },
      { once: true }
    );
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
    withFallback(img, seed);
    img.setAttribute("src", pickReplacement(seed, img));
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
    const vseed = top.currentSrc || top.getAttribute("poster") || "v";
    withFallback(rep, vseed);
    rep.src = pickReplacement(vseed, top);
    rep.style.cssText = `width:${r.width || 320}px;height:${r.height || 180}px;object-fit:cover;display:block;max-width:100%`;
    top.before(rep);
    top.setAttribute(ATTR, "hide");
  }

  // Pictures that are CSS backgrounds (video thumbnails, hero images). Only the background is
  // removed or replaced, text overlaid on it stays.
  function bgElements(c) {
    const out = [];
    const list = [c, ...c.querySelectorAll("div, span, a, figure, section, button, li")];
    for (let i = 0; i < list.length && i < 400; i++) {
      const el = list[i];
      if (el.closest(`[${PH}]`) || el.hasAttribute("data-deafd-bg")) continue;
      const bg = getComputedStyle(el).backgroundImage;
      if (!bg || bg === "none" || !/url\(/.test(bg)) continue;
      const r = el.getBoundingClientRect();
      if (r.width && r.width < 48) continue;
      out.push(el);
    }
    return out;
  }

  function swapBg(el) {
    el.setAttribute("data-deafd-bg", el.style.getPropertyValue("background-image") || "\u0000");
    const value =
      settings.mode === "replace"
        ? `url("${pickReplacement(getComputedStyle(el).backgroundImage, el)}")`
        : "none";
    el.style.setProperty("background-image", value, "important");
    if (settings.mode === "replace") el.style.setProperty("background-size", "cover", "important");
  }

  function restoreBg(el) {
    const v = el.getAttribute("data-deafd-bg");
    if (v === "\u0000") el.style.removeProperty("background-image");
    else el.style.setProperty("background-image", v);
    el.style.removeProperty("background-size");
    el.removeAttribute("data-deafd-bg");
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
    for (const el of bgElements(c)) swapBg(el);
  }

  // Dispatch one hit according to the "block" target: all | images | text.
  // kind: "text" (keyword in a text node) or "attr" (link/image/attribute hit).
  // Navigation (menus, topic strips) is not content: leave it alone.
  const NAV_CLASS = /(^|[\s_-])(nav|navbar|navigation|mainnav|topnav|subnav|menu)([\s_-]|$)/i;
  function inNav(el) {
    if (el.closest('nav, [role="navigation"], [role="menubar"], [role="menu"]')) return true;
    // the page header (not the header of an article card)
    const head = el.closest("header, [role=banner]");
    if (head && !head.closest("article, main, li")) return true;
    for (let n = el, i = 0; n && i < 5; n = n.parentElement, i++) {
      if (typeof n.className === "string" && NAV_CLASS.test(n.className) && (n.textContent || "").length < 600) return true;
    }
    return false;
  }

  function applyHit(el, kind) {
    if (inNav(el)) return;
    lastHit = el;
    try {
      applyHitInner(el, kind);
    } finally {
      lastHit = null;
    }
  }

  // Several links to the same target that sit close together (a topic heading plus its
  // "alle Beiträge" link, image link + headline link ...) belong to one block: hide the smallest
  // small ancestor that holds them all, instead of leaving half of it behind.
  function groupUp(c) {
    const a = c.matches("a[href]") ? c : c.querySelector("a[href]") || c.closest("a[href]");
    if (!a) return c;
    const href = a.getAttribute("href");
    if (!href || href.startsWith("#") || href.length < 2) return c;
    let others;
    try {
      others = [...document.querySelectorAll(`a[href="${href.replace(/["\\]/g, "\\$&")}"]`)].filter((x) => x !== a && !c.contains(x));
    } catch { return c; }
    let best = null;
    for (const o of others) {
      let n = c.parentElement;
      while (n && !n.contains(o)) n = n.parentElement;
      if (!n || NEVER.has(n.tagName) || n === document.body || n === document.documentElement) continue;
      if ((n.textContent || "").length > 600) continue;
      if (!best || best.contains(n)) best = n;
    }
    return best || c;
  }

  function applyHitInner(el, kind) {
    const target = settings.target;
    if (target === "all") {
      let c = kind === "attr" ? attrContainer(el) : findContainer(el);
      if (c) c = groupUp(c);
      if (c && !excluded(c.textContent || "")) hide(c);
      return;
    }
    if (target === "images") {
      let c = cardOf(el);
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
      if (settings.matchAttributes && u.pathname.length > 1 && slugMatcher && slugMatcher.test(slugText(u.pathname))) return slugText(u.pathname);
    } else if (tag === "IMG") {
      if (!settings.matchAttributes) return null;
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
    if (!settings.matchAttributes) return null;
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
      if (el.hasAttribute(ATTR) || el.closest(SKIP)) continue;
      const hit = attrHit(el);
      if (hit === null) continue;
      if (excluded(hit)) continue;
      applyHit(el, "attr");
    }
  }

  function textHit(n) {
    const p = n.parentElement;
    if (!p || SKIP_TAGS.has(p.tagName) || p.isContentEditable) return false;
    if (n.nodeValue.length < 3 || !matches(n.nodeValue)) return false;
    if (p.closest(SKIP)) return false;
    return true;
  }

  // Single text node (cheap path for characterData / appended text during page load).
  function scanText(n) {
    if (!n.isConnected || !textHit(n)) return;
    const el = n.parentElement;
    if (inScope(el)) applyHit(el, "text");
    coalesce();
  }

  function scan(root) {
    if (!root || !root.isConnected) return;
    const base = root.nodeType === Node.ELEMENT_NODE ? root : root.parentElement;
    if (!base || base.closest(SKIP)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => (textHit(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT)
    });
    const hits = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) hits.push(n.parentElement);
    for (const el of hits) {
      if (!inScope(el)) continue;
      applyHit(el, "text");
    }
    if (settings.matchAttributes || domains.length || pathRes.length) scanAttributes(base);
    coalesce();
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
    if (settings.target === "all" && hostBlocked(location.hostname.toLowerCase())) return t("ov_block_site");
    if (!settings.articleOverlay || settings.target !== "all") return null;
    const ld = ldNodes();
    const types = ld.flatMap((n) => [].concat(n["@type"] || []));
    const isArticle =
      metaAll('meta[property="og:type"]').some((t) => /article/i.test(t)) ||
      types.some((t) => /Article|Posting/i.test(String(t))) ||
      !!document.querySelector("article h1, h1[itemprop=headline], article [itemprop=headline]");
    const slug = slugText(location.pathname);
    if (pathBlocked(location.pathname)) return t("ov_block_url");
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
    if (titles.some((t) => matches(t))) return t("ov_headline");
    if (slugMatcher && slugMatcher.test(slug)) return t("ov_url");
    if (tags.some((t) => matches(t) || (slugMatcher && slugMatcher.test(t)))) return t("ov_tags");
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
    h.textContent = t("ov_title");
    const p = document.createElement("p");
    p.textContent = reason;
    box.append(h, p);
    const row = document.createElement("div");
    const back = document.createElement("button");
    back.textContent = t("ov_back");
    back.addEventListener("click", () => {
      history.back();
      setTimeout(() => { if (overlay) location.href = "about:blank"; }, 400);
    });
    row.append(back);
    if (settings.mode !== "hide") {
      const show = document.createElement("button");
      show.textContent = t("ov_show");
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

  // Throttled page-level check (article overlay). More eager while the page is still loading.
  function maybeCheckPage() {
    const gap = document.readyState === "loading" ? 250 : 1500;
    if (location.href !== lastHref || (!overlay && Date.now() - lastCheck > gap)) checkPage();
  }

  // Runs synchronously inside the MutationObserver callback (a microtask), i.e. before the
  // browser paints the new nodes, so matching content never flashes on screen.
  function handleMutations(muts) {
    maybeCheckPage();
    const elements = new Set();
    const texts = new Set();
    for (const m of muts) {
      if (m.type === "characterData") {
        texts.add(m.target);
      } else {
        for (const n of m.addedNodes) {
          if (n.nodeType === Node.ELEMENT_NODE) {
            if (!n.hasAttribute(PH) && !n.hasAttribute(OV) && !n.hasAttribute(POP) && !n.hasAttribute(TAG)) elements.add(n);
          } else if (n.nodeType === Node.TEXT_NODE) {
            texts.add(n);
          }
        }
      }
    }
    // drop roots that live inside another root we are about to scan anyway
    const roots = [...elements].filter((e) => {
      for (let p = e.parentElement; p; p = p.parentElement) if (elements.has(p)) return false;
      return true;
    });
    for (const r of roots) scan(r);
    for (const t of texts) {
      if (!t.parentElement || roots.some((r) => r.contains(t))) continue;
      scanText(t);
    }
  }

  function startObserver() {
    if (observer) return;
    observer = new MutationObserver(handleMutations);
    observer.observe(document.documentElement, { childList: true, subtree: true, characterData: true });
  }

  function stopObserver() {
    if (observer) observer.disconnect();
    observer = null;
  }

  function reset() {
    document.querySelectorAll(`[${PH}],[${TAG}]`).forEach((n) => { if (n._ro) n._ro.disconnect(); n.remove(); });
    document.querySelectorAll("[data-deafd-rep]").forEach((n) => n.remove());
    document.querySelectorAll("[data-deafd-bg]").forEach(restoreBg);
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
    const terms = [...settings.keywords, ...settings.names];
    matchers = buildMatchers(terms);
    // URL slugs and file names are lowercase: a 2-letter term like "JA" would match every
    // "ja" (yes, Japanese locale paths /ja/ ...). Short terms only count in real text.
    const all = terms.map((k) => k.trim()).filter((k) => k.length > 2);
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
    startObserver();
    scan(document.documentElement);
    setTimeout(() => { if (settings && observer) checkPage(); }, 1500);
  }

  chrome.runtime.onMessage.addListener((msg, _sender, respond) => {
    if (msg && msg.type === "deafd-count") {
      respond({ count: document.querySelectorAll(`[${ATTR}]`).length + (overlay ? 1 : 0), blocked: !!overlay });
    } else if (msg && msg.type === "deafd-reveal-all") {
      // show everything until the page is reloaded or a setting changes
      hidePop();
      stopObserver();
      reset();
      respond({ ok: true });
    }
  });

  function load() {
    chrome.storage.local.get(null, (stored) => {
      settings = deafdSettings(stored);
      if (document.documentElement) {
        apply();
        document.documentElement.setAttribute("data-deafd-ready", "");
      }
    });
  }

  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "local") load();
  });

  load();

  // Late meta tags / JSON-LD: check again when the document is parsed and when it finished loading.
  for (const ev of ["DOMContentLoaded", "load"]) {
    window.addEventListener(ev, () => { if (settings && observer) checkPage(); }, { once: true });
  }
})();
