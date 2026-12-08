const DROP = new Set([
  "script", "style", "noscript", "object", "embed", "link", "meta", "svg", "math",
  "form", "input", "button", "textarea", "select", "option", "base", "applet", "template",
]);

const ALLOWED = {
  p: ["class"], br: [], h2: ["class"], h3: ["class"], h4: ["class"], strong: [], b: [], em: [], i: [], u: [], s: [],
  blockquote: ["class"], ul: ["class"], ol: ["class"], li: ["class"], a: ["href", "title"], img: ["src", "alt"],
  figure: ["class"], figcaption: [], table: [], thead: [], tbody: [], tr: [],
  th: ["colspan", "rowspan"], td: ["colspan", "rowspan"], caption: [], hr: [],
  pre: ["class"], code: [], mark: ["class"], span: ["style"], iframe: ["src"], div: ["class"],
};

export function isRichHtml(value) {
  return /<\s*\/?\s*[a-z!]/i.test(String(value ?? ""));
}

export function sanitizeArticleHtml(input) {
  const html = String(input ?? "").trim();
  if (!isRichHtml(html)) return html;
  const doc = new DOMParser().parseFromString(`<div id="fito-root">${html}</div>`, "text/html");
  const root = doc.getElementById("fito-root");
  if (!root) return "";
  scrub(root);
  let heading = 0;
  root.querySelectorAll("h2,h3,h4").forEach((node) => {
    heading += 1;
    node.id = `section-${heading}`;
  });
  return root.innerHTML.trim();
}

export function hasArticleContent(value) {
  const html = String(value ?? "");
  if (!isRichHtml(html)) return html.trim() !== "";
  const safe = sanitizeArticleHtml(html);
  if (/<(img|iframe|table)\b/i.test(safe)) return true;
  const doc = new DOMParser().parseFromString(safe, "text/html");
  return (doc.body.textContent || "").trim() !== "";
}

export function articleHeadings(safeHtml) {
  const doc = new DOMParser().parseFromString(String(safeHtml || ""), "text/html");
  return [...doc.querySelectorAll("h2,h3,h4")].map((node) => ({
    id: node.id,
    heading: (node.textContent || "").trim(),
    paragraphs: [],
    bullets: [],
    image: null,
  })).filter((item) => item.heading && item.id);
}

export function editorHtml(value) {
  const text = String(value ?? "").trim();
  if (!text) return "<p><br></p>";
  if (isRichHtml(text)) return sanitizeArticleHtml(text) || "<p><br></p>";
  return text.split(/\n{2,}/).map((part) => `<p>${escapeText(part).replace(/\n/g, "<br>")}</p>`).join("");
}

export function embedUrl(raw) {
  let url;
  try {
    url = new URL(String(raw || "").trim());
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password) return "";
  const host = url.hostname.replace(/^www\./, "").toLowerCase();
  const bits = url.pathname.split("/").filter(Boolean);
  if (host === "youtu.be") return youtube(bits[0]);
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    if (bits[0] === "embed") return youtube(bits[1]);
    return youtube(url.searchParams.get("v"));
  }
  if ((host === "vimeo.com" || host === "player.vimeo.com") && /^\d{3,}$/.test(bits.at(-1) || "")) {
    return `https://player.vimeo.com/video/${bits.at(-1)}`;
  }
  if (host === "aparat.com") {
    const marker = bits.indexOf("videohash");
    const hash = marker >= 0 ? bits[marker + 1] : (bits[0] === "v" ? bits[1] : "");
    return hash && /^[\w-]{4,}$/.test(hash)
      ? `https://www.aparat.com/video/video/embed/videohash/${hash}/vt/frame`
      : "";
  }
  return "";
}

export function linkHref(value) {
  const href = String(value || "").trim();
  if (href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") && !href.includes("..")) return href;
  if (/^#[A-Za-z0-9_-]+$/.test(href)) return href;
  let url;
  try {
    url = new URL(href);
  } catch {
    return "";
  }
  if (url.username || url.password) return "";
  if (url.protocol === "mailto:" || url.protocol === "tel:") return url.toString();
  if (url.protocol !== "http:" && url.protocol !== "https:") return "";
  if (blockedHost(url.hostname)) return "";
  return url.toString();
}

const ALIGN = ["fito-right", "fito-left", "fito-center"];
const SIZE = ["fito-size-s", "fito-size-m", "fito-size-l"];
const MARKS = ["fito-mark-yellow", "fito-mark-green", "fito-mark-blue", "fito-mark-pink"];

function keepClass(tag, raw) {
  const allowed = tag === "div"
    ? ["fito-table", "fito-embed"]
    : tag === "figure"
      ? [...ALIGN, ...SIZE]
      : tag === "mark"
        ? MARKS
      : ["p", "h2", "h3", "h4", "blockquote", "li", "ul", "ol", "pre"].includes(tag)
        ? ALIGN
        : [];
  const tokens = String(raw || "").split(/\s+/).filter((token, index, list) => allowed.includes(token) && list.indexOf(token) === index);
  const align = tokens.filter((token) => ALIGN.includes(token)).slice(-1);
  const size = tokens.filter((token) => SIZE.includes(token)).slice(-1);
  const mark = tokens.filter((token) => MARKS.includes(token)).slice(-1);
  const rest = tokens.filter((token) => !ALIGN.includes(token) && !SIZE.includes(token) && !MARKS.includes(token));
  return [...rest, ...size, ...align, ...mark].join(" ");
}

function youtube(id) {
  return id && /^[\w-]{6,64}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : "";
}

function scrub(node) {
  [...node.childNodes].forEach((child) => {
    if (child.nodeType === Node.COMMENT_NODE) {
      child.remove();
      return;
    }
    if (child.nodeType !== Node.ELEMENT_NODE) return;
    const tag = child.tagName.toLowerCase();
    if (DROP.has(tag)) {
      child.remove();
      return;
    }
    scrub(child);
    if (!child.parentNode) return;
    if (!Object.prototype.hasOwnProperty.call(ALLOWED, tag)) {
      unwrap(child);
      return;
    }
    if (tag === "div" && !["fito-table", "fito-embed"].includes(keepClass(tag, child.getAttribute("class")))) {
      unwrap(child);
      return;
    }
    if (tag === "a") {
      keepLink(child);
      return;
    }
    if (["p", "h2", "h3", "h4", "blockquote", "li", "td", "th", "pre"].includes(tag)) {
      const found = String(child.getAttribute("style") || "").match(/text-align\s*:\s*(left|right|center)/i);
      if (found) child.classList.add({ left: "fito-left", right: "fito-right", center: "fito-center" }[found[1].toLowerCase()]);
    }
    if (tag === "span") {
      keepPaint(child);
      return;
    }
    if (tag === "img") {
      placeImage(child);
      return;
    }
    if (tag === "iframe") {
      keepFrame(child);
      return;
    }
    if (tag === "pre" || tag === "mark") {
      [...child.querySelectorAll(tag)].forEach((inner) => unwrap(inner));
    }
    [...child.attributes].forEach((attr) => {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on") || !ALLOWED[tag].includes(name)) child.removeAttribute(attr.name);
    });
    if (tag === "th" || tag === "td") {
      ["colspan", "rowspan"].forEach((name) => {
        const span = Number(child.getAttribute(name));
        if (!Number.isInteger(span) || span < 2 || span > 8) child.removeAttribute(name);
      });
    }
    if (ALLOWED[tag].includes("class")) {
      const clean = keepClass(tag, child.getAttribute("class"));
      if (clean) child.setAttribute("class", clean);
      else child.removeAttribute("class");
    }
  });
}

function keepLink(node) {
  const href = linkHref(node.getAttribute("href"));
  const title = (node.getAttribute("title") || "").trim().slice(0, 180);
  if (!href) {
    unwrap(node);
    return;
  }
  [...node.attributes].forEach((attr) => node.removeAttribute(attr.name));
  node.setAttribute("href", href);
  if (title) node.setAttribute("title", title);
  if (/^https?:/i.test(href)) {
    node.setAttribute("target", "_blank");
    node.setAttribute("rel", "noopener noreferrer");
  }
}

function keepPaint(node) {
  const style = paintStyle(node.getAttribute("style"));
  if (!style) {
    unwrap(node);
    return;
  }
  [...node.attributes].forEach((attr) => node.removeAttribute(attr.name));
  node.setAttribute("style", style);
}

function paintStyle(raw) {
  const kept = [];
  for (const part of String(raw || "").split(";")) {
    const split = part.indexOf(":");
    if (split < 0) continue;
    const key = part.slice(0, split).trim().toLowerCase();
    const value = part.slice(split + 1).trim().toLowerCase();
    if ((key === "color" || key === "background-color") && /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/.test(value)) {
      kept.push(`${key}: ${value}`);
    }
  }
  return kept.join("; ");
}

function placeImage(img) {
  const style = img.getAttribute("style") || "";
  const className = `${img.getAttribute("class") || ""} ${img.parentElement?.tagName === "FIGURE" ? img.parentElement.getAttribute("class") || "" : ""}`;
  const width = Number(img.getAttribute("width")) || Number((style.match(/(?:^|;)\s*width:\s*(\d+)px/i) || [])[1]);
  const align = /float:\s*left/i.test(style) || /(^|\s)align-left(\s|$)/.test(className) ? "fito-left"
    : /float:\s*right/i.test(style) || /(^|\s)align-right(\s|$)/.test(className) ? "fito-right"
      : /(^|\s)align-center(\s|$)/.test(className) ? "fito-center" : "";
  const size = !Number.isFinite(width) || width <= 0 ? "" : width <= 260 ? "fito-size-s" : width <= 520 ? "fito-size-m" : "fito-size-l";
  const existing = img.parentElement?.tagName === "FIGURE" ? img.parentElement.getAttribute("class") || "" : "";
  if (!keepImage(img)) return;
  let figure = img.parentElement?.tagName === "FIGURE" ? img.parentElement : null;
  if (!figure) {
    figure = img.ownerDocument.createElement("figure");
    img.replaceWith(figure);
    figure.appendChild(img);
  }
  const prev = keepClass("figure", existing).split(" ").filter(Boolean);
  const prevSize = prev.find((token) => token.startsWith("fito-size-")) || "fito-size-m";
  const prevAlign = prev.find((token) => ["fito-left", "fito-right", "fito-center"].includes(token)) || "fito-center";
  figure.setAttribute("class", `${size || prevSize} ${align || prevAlign}`);
}

function keepImage(node) {
  const src = imageSrc(node.getAttribute("src"));
  const alt = (node.getAttribute("alt") || "").trim().slice(0, 180);
  if (!src || !alt) {
    node.remove();
    return;
  }
  [...node.attributes].forEach((attr) => node.removeAttribute(attr.name));
  node.setAttribute("src", src);
  node.setAttribute("alt", alt);
  node.setAttribute("loading", "lazy");
}

function keepFrame(node) {
  const src = embedUrl(node.getAttribute("src"));
  if (!src) {
    node.remove();
    return;
  }
  [...node.attributes].forEach((attr) => node.removeAttribute(attr.name));
  node.setAttribute("src", src);
  node.setAttribute("title", "ویدیو");
  node.setAttribute("loading", "lazy");
  node.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
  node.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
  node.setAttribute("allow", "accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture");
}

function imageSrc(value) {
  const src = String(value || "").trim();
  if (/^\/storage\/blog-media\/[A-Za-z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/.test(src)) return src;
  let url;
  try {
    url = new URL(src);
  } catch {
    return "";
  }
  if (url.protocol !== "https:" || url.username || url.password || blockedHost(url.hostname)) return "";
  return `${url.origin}${url.pathname}${url.search}`;
}

function blockedHost(host) {
  const name = String(host || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!name || name === "localhost" || name.endsWith(".local") || name.endsWith(".localhost")) return true;
  return isPrivateIp(name);
}

function isPrivateIp(value) {
  const ipv4 = value.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!ipv4) return value.includes(":") && (value === "::1" || value.startsWith("fc") || value.startsWith("fd") || value.startsWith("fe80"));
  const parts = ipv4.slice(1).map(Number);
  if (parts.some((part) => part > 255)) return true;
  const [a, b] = parts;
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function unwrap(node) {
  const parent = node.parentNode;
  if (!parent) return;
  while (node.firstChild) parent.insertBefore(node.firstChild, node);
  node.remove();
}

function escapeText(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}
