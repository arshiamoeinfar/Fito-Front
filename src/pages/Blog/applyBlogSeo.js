const MARK = "data-fito-seo";

export function applyArticleSeo(post) {
  const seo = post?.seo || {};
  const openGraph = seo.open_graph || {};
  const twitter = seo.twitter || {};
  const article = seo.article || {};
  const title = first(seo.title, post?.seo_title, post?.title);
  const description = first(seo.description, post?.meta_description, post?.excerpt);
  const path = `/blog/${encodeURI(post?.slug || "")}`;
  const canonical = absoluteUrl(first(seo.canonical, post?.canonical_url), path);
  const image = absoluteUrl(first(openGraph.image, post?.og_image_url, post?.cover_url));
  const keywords = unique(seo.keywords);

  clearBlogSeo();
  document.title = title ? `${title} | فیتو` : "فیتو";
  meta("name", "description", description);
  meta("name", "robots", first(seo.robots, post?.robots, "index,follow"));
  if (keywords.length) meta("name", "keywords", keywords.join("، "));
  link("canonical", canonical);

  meta("property", "og:type", openGraph.type || "article");
  meta("property", "og:title", first(openGraph.title, title));
  meta("property", "og:description", first(openGraph.description, description));
  meta("property", "og:url", absoluteUrl(openGraph.url, path));
  meta("property", "og:locale", openGraph.locale || "fa_IR");
  meta("property", "og:site_name", openGraph.site_name || "فیتو");
  meta("property", "og:image", image);
  meta("property", "article:published_time", article.published_time || post?.published_at_iso);
  meta("property", "article:modified_time", article.modified_time);
  meta("property", "article:author", first(article.author, post?.author_name));
  meta("property", "article:section", article.section || post?.category);
  (article.tags || keywords).forEach((tag) => meta("property", "article:tag", tag));

  const twitterImage = absoluteUrl(first(twitter.image, image));
  meta("name", "twitter:card", twitter.card || (twitterImage ? "summary_large_image" : "summary"));
  meta("name", "twitter:title", first(twitter.title, title));
  meta("name", "twitter:description", first(twitter.description, description));
  meta("name", "twitter:image", twitterImage);

  const schemas = Array.isArray(seo.schema) ? seo.schema.map((item) => rewriteUrls(item)) : [];
  schemas.forEach((item) => {
    const script = document.createElement("script");
    script.type = "application/ld+json";
    script.setAttribute(MARK, "");
    script.textContent = JSON.stringify(item);
    document.head.appendChild(script);
  });
}

export function applyListingSeo({ title, description, path, type = "Blog" }) {
  const canonical = absoluteUrl("", path);
  clearBlogSeo();
  document.title = title ? `${title} | فیتو` : "فیتو";
  meta("name", "description", description);
  meta("name", "robots", "index,follow");
  link("canonical", canonical);
  meta("property", "og:type", "website");
  meta("property", "og:title", title);
  meta("property", "og:description", description);
  meta("property", "og:url", canonical);
  meta("property", "og:locale", "fa_IR");
  meta("property", "og:site_name", "فیتو");
  meta("name", "twitter:card", "summary");
  meta("name", "twitter:title", title);
  meta("name", "twitter:description", description);
  jsonLd({
    "@context": "https://schema.org",
    "@type": type,
    name: title,
    description,
    url: canonical,
    inLanguage: "fa-IR",
    isPartOf: { "@type": "WebSite", name: "فیتو", url: window.location.origin },
  });
}

export function clearBlogSeo() {
  document.querySelectorAll(`[${MARK}]`).forEach((node) => node.remove());
}

function jsonLd(data) {
  const script = document.createElement("script");
  script.type = "application/ld+json";
  script.setAttribute(MARK, "");
  script.textContent = JSON.stringify(data);
  document.head.appendChild(script);
}

function meta(attr, key, content) {
  const value = String(content ?? "").trim();
  if (!value) return;
  const node = document.createElement("meta");
  node.setAttribute(attr, key);
  node.setAttribute("content", value);
  node.setAttribute(MARK, "");
  document.head.appendChild(node);
}

function link(rel, href) {
  const value = String(href ?? "").trim();
  if (!value) return;
  const node = document.createElement("link");
  node.setAttribute("rel", rel);
  node.setAttribute("href", value);
  node.setAttribute(MARK, "");
  document.head.appendChild(node);
}

function first(...values) {
  return values.find((value) => String(value ?? "").trim()) || "";
}

function unique(values) {
  return [...new Set((values || []).map((value) => String(value).trim()).filter(Boolean))];
}

function absoluteUrl(value, fallbackPath = "") {
  const origin = window.location.origin;
  const text = String(value ?? "").trim();
  if (!text) return fallbackPath ? `${origin}${fallbackPath}` : "";
  if (text.startsWith("/")) return `${origin}${text}`;
  try {
    const url = new URL(text);
    if (!["http:", "https:"].includes(url.protocol)) return text;
    if (["localhost", "127.0.0.1", "0.0.0.0", "[::1]"].includes(url.hostname)) {
      return `${origin}${url.pathname}${url.search}${url.hash}`;
    }
    return url.toString();
  } catch {
    return text;
  }
}

function rewriteUrls(value) {
  if (typeof value === "string") return absoluteUrl(value) || value;
  if (Array.isArray(value)) return value.map(rewriteUrls);
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, rewriteUrls(item)]));
  }
  return value;
}
