import { useEffect, useMemo, useRef, useState } from "react";
import tinymce from "tinymce/tinymce";
import "tinymce/models/dom";
import "tinymce/themes/silver";
import "tinymce/icons/default";
import "tinymce/plugins/advlist";
import "tinymce/plugins/autolink";
import "tinymce/plugins/lists";
import "tinymce/plugins/link";
import "tinymce/plugins/image";
import "tinymce/plugins/table";
import "tinymce/plugins/charmap";
import "tinymce/plugins/fullscreen";
import "tinymce/plugins/wordcount";
import "tinymce/plugins/directionality";
import "tinymce/skins/ui/oxide/skin.css";
import contentUiCss from "tinymce/skins/ui/oxide/content.css?inline";
import contentCss from "tinymce/skins/content/default/content.css?inline";
import { editorHtml, embedUrl, linkHref, sanitizeArticleHtml } from "../Blog/articleHtml";

const ARTICLE_CSS = `
body.mce-content-body { direction: rtl; font-size: 14px; line-height: 2; color: #1f2937; }
h2, h3, h4 { font-weight: 800; line-height: 1.7; margin: 1.4rem 0 0.6rem; }
h2 { font-size: 1.45rem; } h3 { font-size: 1.2rem; } h4 { font-size: 1.05rem; }
p { margin: 0 0 0.9rem; }
ul, ol { margin: 0 0 0.9rem; padding-inline-start: 1.25rem; }
a { color: #007bff; }
blockquote { margin: 1rem 0; padding: 0.75rem 1rem; border-inline-start: 3px solid #007bff; border-radius: 1rem; background: #f4f8ff; }
.fito-right { text-align: right; } .fito-left { text-align: left; } .fito-center { text-align: center; }
img { max-width: 100%; height: auto; border-radius: 1.25rem; }
figure { width: min(420px, 85%); margin: 1rem auto; }
figure img { width: 100%; display: block; }
figure.fito-size-s { width: min(220px, 70%); }
figure.fito-size-m { width: min(420px, 85%); }
figure.fito-size-l { width: 100%; }
figure.fito-right { margin-right: 0; margin-left: auto; }
figure.fito-left { margin-left: 0; margin-right: auto; }
figure.fito-center { margin-right: auto; margin-left: auto; }
figcaption { margin-top: 0.35rem; text-align: center; font-size: 0.75rem; color: #6b7280; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #e6eaf0; padding: 0.55rem 0.7rem; }
th { background: #f7fafe; }
.fito-embed { position: relative; width: 100%; margin: 1rem 0; padding-top: 56.25%; }
.fito-embed iframe { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; border-radius: 1.25rem; }
pre { overflow-x: auto; border-radius: 1rem; background: #0f172a; color: #e2e8f0; padding: 0.9rem 1rem; direction: ltr; text-align: left; }
`;

export default function ArticleEditor({ value, onChange, keyword = "" }) {
  const host = useRef(null);
  const editorRef = useRef(null);
  const onChangeRef = useRef(onChange);
  const [source, setSource] = useState(() => editorHtml(value));
  const [mode, setMode] = useState("visual");
  const [failed, setFailed] = useState("");
  const stats = useMemo(() => inspect(source, keyword), [source, keyword]);
  onChangeRef.current = onChange;

  useEffect(() => {
    const node = host.current;
    if (!node) return undefined;
    let dead = false;
    let editor;
    const timer = window.setTimeout(() => {
      tinymce.addI18n("fa", FA);
      const previous = tinymce.get(node.id);
      previous?.remove();
      tinymce.init({
      target: node,
      license_key: "gpl",
      directionality: "rtl",
      menubar: false,
      branding: false,
      promotion: false,
      statusbar: true,
      elementpath: false,
      height: 460,
      min_height: 320,
      resize: true,
      language: "fa",
      toolbar_mode: "wrap",
      plugins: "advlist autolink lists link image table charmap fullscreen wordcount directionality",
      toolbar: [
        "blocks | bold italic underline strikethrough | forecolor backcolor | alignright aligncenter alignleft | bullist numlist blockquote",
        "fitolink unlink | image fitovideo table | removeformat undo redo fullscreen",
      ],
      block_formats: "بند=p; تیتر ۲=h2; تیتر ۳=h3; تیتر ۴=h4; نقل‌قول=blockquote; کد=pre",
      placeholder: "متن را بنویسید. برای لینک، رنگ و درشت‌کردن، اول همان متن را انتخاب کنید.",
      skin: false,
      content_css: false,
      content_style: `${contentUiCss}\n${contentCss}\n${ARTICLE_CSS}`,
      relative_urls: false,
      remove_script_host: false,
      convert_urls: false,
      entity_encoding: "raw",
      browser_spellcheck: true,
      image_title: false,
      image_caption: true,
      automatic_uploads: true,
      images_file_types: "jpg,jpeg,png,webp,gif",
      paste_data_images: false,
      object_resizing: "img",
      extended_valid_elements: "iframe[src|title|loading|referrerpolicy|sandbox|allow|class],span[style],mark[class],figure[class],figcaption",
      valid_children: "+div[iframe],+figure[img|figcaption]",
      formats: {
        underline: { inline: "u", exact: true },
        strikethrough: { inline: "s", exact: true },
        alignleft: { selector: "p,h2,h3,h4,td,th,li,blockquote,pre", classes: "fito-left" },
        aligncenter: { selector: "p,h2,h3,h4,td,th,li,blockquote,pre", classes: "fito-center" },
        alignright: { selector: "p,h2,h3,h4,td,th,li,blockquote,pre", classes: "fito-right" },
      },
      images_upload_handler: uploadImage,
      setup(instance) {
        instance.ui.registry.addButton("fitolink", {
          icon: "link",
          tooltip: "لینک",
          onAction: () => openLink(instance),
        });
        instance.ui.registry.addButton("fitovideo", {
          icon: "embed-page",
          tooltip: "ویدیو",
          onAction: () => openVideo(instance),
        });
        const publish = () => {
          const html = sanitizeArticleHtml(instance.getContent());
          setSource(html);
          onChangeRef.current(html);
        };
        instance.on("Change Input Undo Redo SetContent", publish);
      },
    }).then((editors) => {
      editor = editors?.[0];
      if (!editor) return;
      if (dead) {
        editor.remove();
        return;
      }
      editorRef.current = editor;
    }).catch((error) => {
      if (!dead) setFailed(error?.message || "ویرایشگر باز نشد.");
    });
    }, 0);
    return () => {
      dead = true;
      window.clearTimeout(timer);
      editor?.remove();
      editorRef.current = null;
    };
  }, []);

  function showHtml() {
    const editor = editorRef.current;
    if (!editor) return;
    const html = sanitizeArticleHtml(editor.getContent());
    if (host.current) host.current.value = html;
    editor.hide();
    setMode("html");
    setSource(html);
    onChangeRef.current(html);
  }

  function showVisual() {
    const editor = editorRef.current;
    if (!editor || !host.current) return;
    const html = sanitizeArticleHtml(host.current.value) || "<p><br></p>";
    editor.show();
    editor.setContent(html);
    setMode("visual");
    setSource(html);
    onChangeRef.current(html);
  }

  return (
    <div className="fito-editor-shell grid min-w-0 gap-2">
      <div className="flex w-fit rounded-full bg-[#F4F8FF] p-1">
        <button type="button" className={tab(mode === "visual")} onClick={showVisual}>دیداری</button>
        <button type="button" className={tab(mode === "html")} onClick={showHtml}>متن</button>
      </div>
      {failed ? <p className="rounded-2xl bg-[#FFF4E5] px-3 py-2 text-xs text-[#B45309]">{failed}</p> : null}
      <textarea id="article-body-editor" ref={host} defaultValue={editorHtml(value)} aria-label="متن مقاله" dir={mode === "html" ? "ltr" : "rtl"} className="min-h-64 w-full rounded-2xl border border-[#E6EAF0] bg-white px-4 py-3 font-mono text-xs leading-6 text-[#1F2937] outline-none focus:border-[#007BFF]" />
      <ul className="flex flex-wrap gap-2 text-[11px] text-[#526070]">
        <li className="rounded-full bg-white px-3 py-1">{stats.words} واژه</li>
        <li className="rounded-full bg-white px-3 py-1">{stats.headings ? `${stats.headings} تیتر` : "تیتر ۲ هنوز نیست"}</li>
        <li className="rounded-full bg-white px-3 py-1">{stats.images ? `${stats.images} تصویر` : "بدون تصویر"}{stats.missingAlt ? `، ${stats.missingAlt} بدون توضیح` : ""}</li>
        <li className="rounded-full bg-white px-3 py-1">{stats.links ? `${stats.links} لینک` : "بدون لینک"}</li>
        {keyword ? <li className={`rounded-full px-3 py-1 ${stats.keywordOk ? "bg-[#E8F7EF] text-[#16845A]" : "bg-[#FFF4E5] text-[#B45309]"}`}>{stats.keywordOk ? "کلمه کلیدی در متن هست" : "کلمه کلیدی در متن نیست"}</li> : null}
      </ul>
    </div>
  );
}

const FA = {
  Bold: "درشت",
  Italic: "کج",
  Underline: "زیرخط",
  Strikethrough: "خط‌خورده",
  "Text color": "رنگ متن",
  "Background color": "هایلایت",
  "Text color {0}": "رنگ متن",
  "Background color {0}": "هایلایت",
  "Align left": "چپ‌چین",
  "Align center": "وسط‌چین",
  "Align right": "راست‌چین",
  "Bullet list": "فهرست",
  "Numbered list": "شماره‌دار",
  Blockquote: "نقل‌قول",
  "Remove link": "برداشتن لینک",
  "Insert/edit image": "تصویر",
  Table: "جدول",
  "Clear formatting": "پاک‌کردن قالب",
  Undo: "برگردان",
  Redo: "ازنو",
  Fullscreen: "تمام‌صفحه",
  Blocks: "بند",
  Paragraph: "بند",
  "Heading 2": "تیتر ۲",
  "Heading 3": "تیتر ۳",
  "Heading 4": "تیتر ۴",
  Black: "مشکی",
  "{0} words": "{0} واژه",
};

function tab(active) {
  return `rounded-full px-4 py-1.5 text-xs ${active ? "bg-white font-medium text-[#16324F] shadow-sm" : "text-[#526070]"}`;
}

function openLink(editor) {
  const selected = editor.selection.getContent({ format: "text" }).replace(/\u00a0/g, " ").trim();
  if (!selected) {
    notify(editor, "اول متن را انتخاب کنید. همان متن، متن لینک می‌شود.");
    return;
  }
  const bookmark = editor.selection.getBookmark();
  const current = editor.dom.getParent(editor.selection.getNode(), "a[href]");
  editor.windowManager.open({
    title: "لینک",
    body: {
      type: "panel",
      items: [
        { type: "input", name: "href", label: "نشانی", placeholder: "https://" },
        { type: "htmlpanel", html: `<p style="margin:0;color:#526070">متن لینک همان انتخاب شماست: «${escapeHtml(selected)}»</p>` },
      ],
    },
    initialData: { href: current?.getAttribute("href") || "https://" },
    buttons: [
      { type: "cancel", text: "انصراف" },
      { type: "submit", text: "گذاشتن لینک", primary: true },
    ],
    onSubmit(api) {
      const href = linkHref(api.getData().href);
      if (!href) {
        notify(editor, "نشانی لینک مجاز نیست. فقط http، https، مسیر داخلی، ایمیل یا تلفن.");
        return;
      }
      editor.selection.moveToBookmark(bookmark);
      const external = /^https?:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : "";
      if (editor.selection.isCollapsed()) {
        editor.insertContent(`<a href="${escapeHtml(href)}"${external}>${escapeHtml(selected)}</a>`);
      } else {
        const attrs = { href };
        if (external) {
          attrs.target = "_blank";
          attrs.rel = "noopener noreferrer";
        }
        editor.execCommand("mceInsertLink", false, attrs);
      }
      api.close();
    },
  });
}

function openVideo(editor) {
  editor.windowManager.open({
    title: "ویدیو",
    body: {
      type: "panel",
      items: [{ type: "input", name: "url", label: "پیوند یوتیوب، آپارات یا ویمئو" }],
    },
    initialData: { url: "https://" },
    buttons: [
      { type: "cancel", text: "انصراف" },
      { type: "submit", text: "گذاشتن ویدیو", primary: true },
    ],
    onSubmit(api) {
      const src = embedUrl(api.getData().url);
      if (!src) {
        notify(editor, "فقط پیوند یوتیوب، آپارات یا ویمئو مجاز است.");
        return;
      }
      editor.insertContent(`<div class="fito-embed"><iframe src="${escapeHtml(src)}" title="ویدیو"></iframe></div>`);
      api.close();
    },
  });
}

function notify(editor, text) {
  editor.notificationManager.open({ text, type: "warning", timeout: 4000 });
}

function uploadImage(blobInfo) {
  const blob = blobInfo.blob();
  if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(blob.type)) {
    return Promise.reject(new Error("فقط jpg، png، webp یا gif مجاز است."));
  }
  if (blob.size > 4 * 1024 * 1024) {
    return Promise.reject(new Error("حجم تصویر باید کمتر از ۴ مگابایت باشد."));
  }
  const body = new FormData();
  body.append("image", blob, blobInfo.filename());
  return fetch("/api/v1/admin/blog/media", {
    method: "POST",
    credentials: "include",
    headers: { Accept: "application/json" },
    body,
  }).then(async (response) => {
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || typeof payload.url !== "string") {
      throw new Error(payload.message || "بارگذاری تصویر ناموفق بود.");
    }
    return payload.url;
  }).catch((error) => {
    throw new Error(error?.message || "ارتباط با سرور برقرار نشد.");
  });
}

function inspect(html, keyword) {
  const doc = new DOMParser().parseFromString(html || "", "text/html");
  const text = (doc.body.textContent || "").replace(/\s+/g, " ").trim();
  const images = [...doc.querySelectorAll("img")];
  return {
    words: text ? text.split(" ").length : 0,
    headings: doc.querySelectorAll("h2,h3,h4").length,
    images: images.length,
    missingAlt: images.filter((image) => !(image.getAttribute("alt") || "").trim()).length,
    links: doc.querySelectorAll("a").length,
    keywordOk: Boolean(keyword && text.includes(keyword.trim())),
  };
}

function escapeHtml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}
