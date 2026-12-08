import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../Components/shared/Navbar/Navbar";
import HeaderDashBoard from "../../Components/DashBoardAuth/HeaderDashBoard/HeaderDashBoard";
import { api, ApiError } from "../../api/client";
import { hasArticleContent } from "../Blog/articleHtml";
import ArticleEditor from "./ArticleEditor";

const EMPTY_CATEGORY = { name: "", slug: "", parent_id: "", description: "", seo_title: "", meta_description: "", is_visible: true };
const EMPTY_POST = {
  title: "", slug: "", excerpt: "", body: "", blog_category_id: "", cover_url: "", cover_alt: "",
  author_name: "فیتو", status: "draft", seo_title: "", meta_description: "", focus_keyword: "",
  related_keywords: "", canonical_url: "", robots: "index,follow", schema_type: "BlogPosting",
  og_title: "", og_description: "", og_image_url: "", twitter_title: "", twitter_description: "", twitter_image_url: "",
  related_post_ids: [],
};

const STATUS = {
  draft: "پیش‌نویس",
  published: "منتشر شده",
  archived: "بایگانی",
};

const STATUS_TONE = {
  draft: "bg-[#F3F4F6] text-[#4B5563]",
  published: "bg-[#E8F7EF] text-[#16845A]",
  archived: "bg-[#FFF4E5] text-[#B45309]",
};

const control = "w-full min-w-0 rounded-2xl border border-[#E6EAF0] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none transition focus:border-[#007BFF]";

function errorText(caught) {
  return caught instanceof ApiError ? caught.message : "درخواست ناموفق بود.";
}

function flatten(nodes, depth = 0) {
  return nodes.flatMap((node) => [
    { ...node, depth },
    ...flatten(node.children ?? [], depth + 1),
  ]);
}

function countTone(length, min, max) {
  if (!length) return "text-[#98A2B3]";
  if (length < min || length > max) return "text-[#B45309]";
  return "text-[#16845A]";
}

function Labeled({ label, hint, children }) {
  return (
    <label className="grid min-w-0 gap-1.5">
      <span className="text-xs font-medium text-[#526070]">{label}</span>
      {children}
      {hint ? <span className="text-[11px] leading-5 text-[#98A2B3]">{hint}</span> : null}
    </label>
  );
}

function Group({ title, text, children }) {
  return (
    <fieldset className="grid min-w-0 gap-3 rounded-2xl border border-[#EEF2F6] bg-[#F8FAFD] p-3 sm:p-4">
      <legend className="px-1 text-sm font-bold text-[#16324F]">{title}</legend>
      {text ? <p className="-mt-1 text-xs leading-5 text-[#6B7280]">{text}</p> : null}
      {children}
    </fieldset>
  );
}

export default function AdminBlog() {
  const [categories, setCategories] = useState([]);
  const [posts, setPosts] = useState([]);
  const [category, setCategory] = useState(EMPTY_CATEGORY);
  const [post, setPost] = useState(EMPTY_POST);
  const [editingId, setEditingId] = useState(null);
  const [notice, setNotice] = useState("");
  const [panel, setPanel] = useState("posts");
  const [draftKey, setDraftKey] = useState(0);

  const flat = flatten(categories);

  function load() {
    return Promise.all([
      api("/api/v1/admin/blog/categories"),
      api("/api/v1/admin/blog/posts"),
    ]).then(([categoryBody, postBody]) => {
      setCategories(categoryBody.categories ?? []);
      setPosts(postBody.posts ?? []);
    });
  }

  useEffect(() => {
    load().catch((caught) => setNotice(errorText(caught)));
  }, []);

  function setCategoryField(key, value) {
    setCategory((current) => ({ ...current, [key]: value }));
  }

  function setPostField(key, value) {
    setPost((current) => ({ ...current, [key]: value }));
  }

  function resetPost() {
    setPost(EMPTY_POST);
    setEditingId(null);
    setDraftKey((current) => current + 1);
  }

  async function saveCategory(event) {
    event.preventDefault();
    try {
      await api("/api/v1/admin/blog/categories", {
        method: "POST",
        body: { ...category, parent_id: category.parent_id === "" ? null : Number(category.parent_id) },
      });
      setCategory(EMPTY_CATEGORY);
      setNotice("دسته ذخیره شد.");
      await load();
    } catch (caught) {
      setNotice(errorText(caught));
    }
  }

  async function savePost(event) {
    event.preventDefault();
    if (!hasArticleContent(post.body)) {
      setNotice("متن مقاله خالی است.");
      return;
    }
    const body = {
      ...post,
      blog_category_id: post.blog_category_id === "" ? null : Number(post.blog_category_id),
      related_keywords: post.related_keywords.split(/[,،]/).map((item) => item.trim()).filter(Boolean),
      related_post_ids: post.related_post_ids.map(Number),
    };
    try {
      await api(editingId ? `/api/v1/admin/blog/posts/${editingId}` : "/api/v1/admin/blog/posts", {
        method: editingId ? "PATCH" : "POST",
        body,
      });
      setNotice(editingId ? "مقاله به‌روز شد." : "مقاله ساخته شد. تا وقتی وضعیتش منتشر شده نباشد، در سایت دیده نمی‌شود.");
      resetPost();
      await load();
    } catch (caught) {
      setNotice(errorText(caught));
    }
  }

  async function edit(id) {
    try {
      const detail = await api(`/api/v1/admin/blog/posts/${id}`);
      setPanel("posts");
      setEditingId(id);
      setPost({
        ...EMPTY_POST,
        ...detail,
        blog_category_id: detail.category?.id ?? "",
        related_keywords: (detail.seo?.keywords ?? []).filter((word) => word !== detail.seo?.focus_keyword).join("، "),
        seo_title: detail.seo?.title ?? "",
        meta_description: detail.seo?.description ?? "",
        focus_keyword: detail.seo?.focus_keyword ?? "",
        canonical_url: detail.seo?.canonical ?? "",
        robots: detail.seo?.robots ?? "index,follow",
        schema_type: detail.seo?.schema?.[0]?.["@type"] ?? "BlogPosting",
        og_title: detail.seo?.open_graph?.title ?? "",
        og_description: detail.seo?.open_graph?.description ?? "",
        og_image_url: detail.seo?.open_graph?.image ?? "",
        twitter_title: detail.seo?.twitter?.title ?? "",
        twitter_description: detail.seo?.twitter?.description ?? "",
        twitter_image_url: detail.seo?.twitter?.image ?? "",
        related_post_ids: (detail.related ?? []).map((item) => item.id),
      });
      document.getElementById("post-editor")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (caught) {
      setNotice(errorText(caught));
    }
  }

  return (
    <div className="flex min-h-screen justify-center bg-[#F5F7FB]">
      <div className="grid w-full max-w-[1600px] grid-cols-1 gap-6 bg-[#F5F7FB] px-3 pb-8 pt-24 sm:px-4 lg:grid-cols-[90px_minmax(0,1fr)] lg:px-8 lg:py-6">
        <div>
          <Navbar />
        </div>
        <main className="flex min-w-0 flex-col gap-4 py-1 lg:py-3" dir="rtl">
          <HeaderDashBoard title="بلاگ" description="اول دسته بسازید، بعد مقاله. فقط وضعیت «منتشر شده» در صفحه عمومی سایت دیده می‌شود." />

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="grid grid-cols-2 rounded-full bg-white p-1 shadow-sm sm:flex" role="tablist">
              {[
                ["posts", "مقاله‌ها"],
                ["categories", "دسته‌ها"],
              ].map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={panel === key}
                  onClick={() => setPanel(key)}
                  className={`rounded-full px-4 py-2 text-sm ${panel === key ? "bg-[#007BFF] text-white" : "text-[#526070]"}`}
                >
                  {label}
                </button>
              ))}
            </div>
            <Link to="/blog" className="w-fit rounded-full border border-[#D7E6F8] bg-white px-4 py-2 text-sm text-[#007BFF]">
              دیدن بلاگ سایت
            </Link>
          </div>

          {notice ? <p className="rounded-2xl bg-white px-4 py-3 text-sm text-[#16324F] shadow-sm">{notice}</p> : null}

          {panel === "categories" ? (
            <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(240px,320px)]">
              <form onSubmit={saveCategory} className="grid gap-4 rounded-3xl border border-[#EEF2F6] bg-white p-4 shadow-sm sm:p-6">
                <div>
                  <h2 className="text-lg font-bold text-[#16324F]">دستهٔ تازه</h2>
                  <p className="mt-1 text-sm leading-6 text-[#6B7280]">اگر والد را انتخاب کنید، دسته زیر همان شاخه می‌نشیند.</p>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Labeled label="نام دسته">
                    <input className={control} value={category.name} onChange={(event) => setCategoryField("name", event.target.value)} required />
                  </Labeled>
                  <Labeled label="اسلاگ" hint="خالی باشد از روی نام ساخته می‌شود.">
                    <input className={control} dir="ltr" value={category.slug} onChange={(event) => setCategoryField("slug", event.target.value)} />
                  </Labeled>
                </div>
                <Labeled label="دستهٔ والد">
                  <select className={control} value={category.parent_id} onChange={(event) => setCategoryField("parent_id", event.target.value)}>
                    <option value="">بدون والد، دستهٔ اصلی</option>
                    {flat.map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}
                  </select>
                </Labeled>
                <Labeled label="توضیح">
                  <textarea className={`${control} min-h-24`} value={category.description} onChange={(event) => setCategoryField("description", event.target.value)} />
                </Labeled>
                <Group title="سئوی دسته">
                  <Labeled label="عنوان سئو">
                    <input className={control} value={category.seo_title} onChange={(event) => setCategoryField("seo_title", event.target.value)} />
                  </Labeled>
                  <Labeled label="توضیح متا">
                    <textarea className={`${control} min-h-24`} value={category.meta_description} onChange={(event) => setCategoryField("meta_description", event.target.value)} />
                  </Labeled>
                </Group>
                <button className="w-full rounded-full bg-[#007BFF] px-5 py-3 text-sm text-white sm:w-fit" type="submit">ذخیره دسته</button>
              </form>

              <aside className="rounded-3xl border border-[#EEF2F6] bg-white p-4 shadow-sm sm:p-5">
                <h2 className="text-base font-bold text-[#16324F]">دسته‌های موجود</h2>
                <ul className="mt-3 grid gap-2">
                  {flat.length === 0 ? <li className="rounded-2xl bg-[#F7FAFE] px-4 py-6 text-center text-sm text-[#6B7280]">هنوز دسته‌ای ساخته نشده.</li> : null}
                  {flat.map((item) => (
                    <li key={item.id} className="break-words rounded-2xl bg-[#F7FAFE] px-4 py-3 text-sm" style={{ marginRight: item.depth * 12 }}>
                      <span className="font-medium text-[#16324F]">{item.name}</span>
                      <span className="mt-1 block text-xs text-[#6B7280]" dir="ltr">/{item.slug}</span>
                    </li>
                  ))}
                </ul>
              </aside>
            </div>
          ) : (
            <div className="grid gap-4">
              <section className="rounded-3xl border border-[#EEF2F6] bg-white p-4 shadow-sm sm:p-6">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#16324F]">مقاله‌ها</h2>
                    <p className="mt-1 text-sm text-[#6B7280]">{posts.length ? `${posts.length} مقاله` : "هنوز مقاله‌ای نیست."}</p>
                  </div>
                </div>
                <ul className="mt-4 grid gap-2">
                  {posts.length === 0 ? (
                    <li className="rounded-2xl bg-[#F7FAFE] px-4 py-8 text-center text-sm leading-7 text-[#6B7280]">
                      فرم پایین، مقاله را می‌سازد. تا وضعیت را «منتشر شده» نکنید، در سایت نشان داده نمی‌شود.
                    </li>
                  ) : null}
                  {posts.map((item) => (
                    <li key={item.id} className="flex flex-col gap-3 rounded-2xl bg-[#F7FAFE] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="break-words font-medium text-[#16324F]">{item.title}</p>
                        <p className="mt-1 break-words text-xs text-[#6B7280]">{item.focus_keyword || "بدون کلمه کلیدی"}</p>
                      </div>
                      <div className="flex items-center justify-between gap-3 sm:justify-end">
                        <span className={`rounded-full px-3 py-1 text-xs ${STATUS_TONE[item.status] || STATUS_TONE.draft}`}>{STATUS[item.status] || item.status}</span>
                        <button type="button" className="rounded-full bg-white px-4 py-2 text-sm text-[#007BFF]" onClick={() => edit(item.id)}>ویرایش</button>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>

              <form id="post-editor" onSubmit={savePost} className="grid scroll-mt-28 gap-4 rounded-3xl border border-[#EEF2F6] bg-white p-4 shadow-sm sm:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <h2 className="text-lg font-bold text-[#16324F]">{editingId ? "ویرایش مقاله" : "نوشتن مقاله"}</h2>
                    <p className="mt-1 text-sm leading-6 text-[#6B7280]">متن، وضعیت انتشار و سئو را جدا پر کنید.</p>
                  </div>
                  {editingId ? (
                    <button type="button" className="w-fit rounded-full border border-[#E6EAF0] px-4 py-2 text-sm text-[#526070]" onClick={resetPost}>انصراف از ویرایش</button>
                  ) : null}
                </div>

                <Group title="متن">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="عنوان">
                      <input className={control} value={post.title} onChange={(event) => setPostField("title", event.target.value)} required />
                    </Labeled>
                    <Labeled label="اسلاگ" hint="خالی باشد از روی عنوان ساخته می‌شود.">
                      <input className={control} dir="ltr" value={post.slug} onChange={(event) => setPostField("slug", event.target.value)} />
                    </Labeled>
                  </div>
                  <Labeled label="خلاصه" hint="روی کارت مقاله در فهرست بلاگ دیده می‌شود.">
                    <textarea className={`${control} min-h-24`} value={post.excerpt} onChange={(event) => setPostField("excerpt", event.target.value)} required />
                  </Labeled>
                  <ArticleEditor
                    key={`${editingId ?? "new"}-${draftKey}`}
                    value={post.body}
                    keyword={post.focus_keyword}
                    onChange={(html) => setPostField("body", html)}
                  />
                </Group>

                <Group title="انتشار">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <Labeled label="دسته">
                      <select className={control} value={post.blog_category_id} onChange={(event) => setPostField("blog_category_id", event.target.value)}>
                        <option value="">بدون دسته</option>
                        {flat.map((item) => <option key={item.id} value={item.id}>{"— ".repeat(item.depth)}{item.name}</option>)}
                      </select>
                    </Labeled>
                    <Labeled label="وضعیت">
                      <select className={control} value={post.status} onChange={(event) => setPostField("status", event.target.value)}>
                        <option value="draft">پیش‌نویس، فقط در مدیریت</option>
                        <option value="published">منتشر شده، روی سایت</option>
                        <option value="archived">بایگانی</option>
                      </select>
                    </Labeled>
                    <Labeled label="نام نویسنده">
                      <input className={control} value={post.author_name} onChange={(event) => setPostField("author_name", event.target.value)} />
                    </Labeled>
                  </div>
                </Group>

                <Group title="سئو" text="عنوان حدود ۷۰ نویسه و توضیح متا بین ۵۰ تا ۱۶۰ نویسه باشد.">
                  <Labeled label="عنوان سئو" hint={<span className={countTone(post.seo_title.length, 1, 70)}>{post.seo_title.length} از ۷۰ نویسه</span>}>
                    <input className={control} value={post.seo_title} onChange={(event) => setPostField("seo_title", event.target.value)} required />
                  </Labeled>
                  <Labeled label="توضیح متا" hint={<span className={countTone(post.meta_description.length, 50, 160)}>{post.meta_description.length} نویسه، بازهٔ مناسب ۵۰ تا ۱۶۰</span>}>
                    <textarea className={`${control} min-h-24`} value={post.meta_description} onChange={(event) => setPostField("meta_description", event.target.value)} required />
                  </Labeled>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="کلمه کلیدی کانونی">
                      <input className={control} value={post.focus_keyword} onChange={(event) => setPostField("focus_keyword", event.target.value)} required />
                    </Labeled>
                    <Labeled label="کلمات مرتبط" hint="با ویرگول جدا شوند.">
                      <input className={control} value={post.related_keywords} onChange={(event) => setPostField("related_keywords", event.target.value)} />
                    </Labeled>
                    <Labeled label="نشانی کانونیکال" hint="خالی یعنی نشانی خود مقاله.">
                      <input className={control} dir="ltr" value={post.canonical_url} onChange={(event) => setPostField("canonical_url", event.target.value)} />
                    </Labeled>
                    <Labeled label="نمایهٔ موتور جستجو">
                      <select className={control} value={post.robots} onChange={(event) => setPostField("robots", event.target.value)}>
                        <option value="index,follow">نمایش در جستجو و دنبال‌کردن لینک</option>
                        <option value="noindex,follow">نبودن در جستجو، دنبال‌کردن لینک</option>
                        <option value="index,nofollow">نمایش در جستجو، بدون دنبال‌کردن لینک</option>
                        <option value="noindex,nofollow">نبودن در جستجو و بدون دنبال‌کردن لینک</option>
                      </select>
                    </Labeled>
                    <Labeled label="نوع اسکیما">
                      <select className={control} value={post.schema_type} onChange={(event) => setPostField("schema_type", event.target.value)}>
                        <option value="BlogPosting">BlogPosting</option>
                        <option value="Article">Article</option>
                      </select>
                    </Labeled>
                  </div>
                </Group>

                <Group title="تصویر و اشتراک‌گذاری">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Labeled label="آدرس تصویر شاخص">
                      <input className={control} dir="ltr" value={post.cover_url} onChange={(event) => setPostField("cover_url", event.target.value)} />
                    </Labeled>
                    <Labeled label="متن جایگزین تصویر">
                      <input className={control} value={post.cover_alt} onChange={(event) => setPostField("cover_alt", event.target.value)} />
                    </Labeled>
                    <Labeled label="عنوان Open Graph">
                      <input className={control} value={post.og_title} onChange={(event) => setPostField("og_title", event.target.value)} />
                    </Labeled>
                    <Labeled label="توضیح Open Graph">
                      <input className={control} value={post.og_description} onChange={(event) => setPostField("og_description", event.target.value)} />
                    </Labeled>
                    <Labeled label="تصویر Open Graph">
                      <input className={control} dir="ltr" value={post.og_image_url} onChange={(event) => setPostField("og_image_url", event.target.value)} />
                    </Labeled>
                    <Labeled label="عنوان شبکه اجتماعی">
                      <input className={control} value={post.twitter_title} onChange={(event) => setPostField("twitter_title", event.target.value)} />
                    </Labeled>
                    <Labeled label="توضیح شبکه اجتماعی">
                      <input className={control} value={post.twitter_description} onChange={(event) => setPostField("twitter_description", event.target.value)} />
                    </Labeled>
                    <Labeled label="تصویر شبکه اجتماعی">
                      <input className={control} dir="ltr" value={post.twitter_image_url} onChange={(event) => setPostField("twitter_image_url", event.target.value)} />
                    </Labeled>
                  </div>
                </Group>

                <Group title="مقاله‌های مرتبط" text="در پایین مقالهٔ منتشرشده به‌صورت اسلایدر می‌آیند.">
                  {posts.filter((item) => item.id !== editingId).length === 0 ? (
                    <p className="text-sm text-[#6B7280]">بعد از داشتن حداقل دو مقاله، این‌جا قابل انتخاب می‌شوند.</p>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {posts.filter((item) => item.id !== editingId).map((item) => (
                        <label key={item.id} className="flex min-w-0 items-start gap-2 rounded-2xl bg-white px-3 py-2 text-sm text-[#16324F]">
                          <input
                            type="checkbox"
                            className="mt-1"
                            checked={post.related_post_ids.includes(item.id)}
                            onChange={(event) => {
                              const ids = event.target.checked
                                ? [...post.related_post_ids, item.id]
                                : post.related_post_ids.filter((id) => id !== item.id);
                              setPostField("related_post_ids", ids);
                            }}
                          />
                          <span className="min-w-0 break-words">{item.title}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </Group>

                <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                  <button className="w-full rounded-full bg-[#16845A] px-5 py-3 text-sm text-white sm:w-fit" type="submit">{editingId ? "ذخیره ویرایش" : "ساخت مقاله"}</button>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
