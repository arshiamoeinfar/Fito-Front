import { useEffect, useState } from "react";
import Navbar from "../../Components/shared/Navbar/Navbar";
import HeaderDashBoard from "../../Components/DashBoardAuth/HeaderDashBoard/HeaderDashBoard";
import { api, ApiError } from "../../api/client";

const TRACKING = [
  { value: "weight_reps", label: "وزنه و تکرار" },
  { value: "reps", label: "تکرار" },
  { value: "duration", label: "زمان" },
  { value: "distance", label: "مسافت" },
];

const control = "w-full min-w-0 rounded-2xl border border-[#E6EAF0] bg-white px-4 py-3 text-sm text-[#1F2937] outline-none transition focus:border-[#007BFF]";

function errorText(caught) {
  return caught instanceof ApiError ? caught.message : "درخواست ناموفق بود.";
}

function mediaUrl(path) {
  if (!path) return "";
  if (/^https?:\/\//i.test(path)) return path;
  return `/storage/${String(path).replace(/^\/+/, "")}`;
}

async function postFile(path, file) {
  const body = new FormData();
  body.append("file", file);
  const response = await fetch(path, { method: "POST", credentials: "include", body });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const message = payload && typeof payload.message === "string" ? payload.message : "درخواست ناموفق بود.";
    throw new ApiError(message, { status: response.status, code: payload?.code ?? null });
  }

  return payload;
}

function emptyForm() {
  return {
    id: null,
    name: "",
    instructions: "",
    goal: "",
    tracking_type: "weight_reps",
    roles: {},
    media: [],
    status: "active",
  };
}

export default function AdminExercises() {
  const [exercises, setExercises] = useState([]);
  const [muscles, setMuscles] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [files, setFiles] = useState([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [muscleQuery, setMuscleQuery] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  function loadExercises(nextPage = page, nextQuery = appliedQuery) {
    const params = new URLSearchParams({ page: String(nextPage), q: nextQuery });
    return api(`/api/v1/admin/exercises?${params}`).then((body) => {
      setExercises(Array.isArray(body?.exercises) ? body.exercises : []);
      setTotal(Number(body?.total) || 0);
      setPage(Number(body?.page) || nextPage);
    });
  }

  useEffect(() => {
    let active = true;

    api("/api/v1/admin/muscles").then(
      (body) => {
        if (active) setMuscles(Array.isArray(body?.muscles) ? body.muscles : []);
      },
      (caught) => {
        if (active) setError(errorText(caught));
      },
    );

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    loadExercises(page, appliedQuery).catch((caught) => {
      if (active) setError(errorText(caught));
    }).finally(() => {
      if (active) setLoading(false);
    });

    return () => {
      active = false;
    };
  }, [page, appliedQuery]);

  function beginCreate() {
    setForm(emptyForm());
    setFiles([]);
    setMuscleQuery("");
    setError("");
    setFileKey((current) => current + 1);
    setOpen(true);
  }

  function closeEditor() {
    setOpen(false);
    setForm(emptyForm());
    setFiles([]);
  }

  function edit(exercise) {
    const roles = {};
    for (const muscle of exercise.muscles ?? []) {
      roles[muscle.muscle_id] = muscle.involvement;
    }
    setForm({
      id: exercise.id,
      name: exercise.name ?? "",
      instructions: exercise.instructions ?? "",
      goal: exercise.goal ?? "",
      tracking_type: exercise.tracking_type ?? "weight_reps",
      roles,
      media: exercise.media ?? [],
      status: exercise.status ?? "active",
    });
    setFiles([]);
    setMuscleQuery("");
    setError("");
    setFileKey((current) => current + 1);
    setOpen(true);
  }

  function setRole(id, role) {
    setForm((current) => {
      const roles = { ...current.roles };
      if (role) roles[id] = role;
      else delete roles[id];
      return { ...current, roles };
    });
  }

  async function save(event) {
    event.preventDefault();
    const musclesPayload = Object.entries(form.roles).map(([id, involvement]) => ({
      muscle_id: Number(id),
      involvement,
    }));

    if (!musclesPayload.some((muscle) => muscle.involvement === "primary")) {
      setError("حداقل یک عضله اصلی لازم است.");
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");

    try {
      const uploaded = [];
      for (const file of files) {
        uploaded.push(await postFile("/api/v1/admin/exercises/media", file));
      }

      const media = [
        ...form.media.map((item, index) => ({
          media_type: item.media_type,
          path: item.path,
          sort_order: index,
        })),
        ...uploaded.map((item, index) => ({
          media_type: item.media_type,
          path: item.path,
          sort_order: form.media.length + index,
        })),
      ];

      const body = {
        name: form.name,
        instructions: form.instructions,
        goal: form.goal,
        tracking_type: form.tracking_type,
        muscles: musclesPayload,
        media,
      };
      await api(form.id ? `/api/v1/admin/exercises/${form.id}` : "/api/v1/admin/exercises", {
        method: form.id ? "PATCH" : "POST",
        body,
      });

      setNotice(form.id ? "حرکت ذخیره شد." : "حرکت به بانک اضافه شد.");
      closeEditor();
      await loadExercises();
      return saved;
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  async function archive(exercise) {
    if (!window.confirm(`«${exercise.name}» از بانک فعال خارج شود؟ برنامه‌های قبلی این حرکت را از دست نمی‌دهند.`)) return;
    setBusy(true);
    setError("");
    try {
      await api(`/api/v1/admin/exercises/${exercise.id}/archive`, { method: "POST", body: {} });
      setNotice("حرکت بایگانی شد و از بانک مربی کنار رفت.");
      await loadExercises();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  async function restore(exercise) {
    setBusy(true);
    setError("");
    try {
      await api(`/api/v1/admin/exercises/${exercise.id}/restore`, { method: "POST", body: {} });
      setNotice("حرکت دوباره در بانک فعال است.");
      await loadExercises();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  async function importFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await postFile("/api/v1/admin/exercises/import", file);
      const failed = Array.isArray(result?.failed) ? result.failed : [];
      const summary = `${result?.created ?? 0} حرکت جدید و ${result?.updated ?? 0} حرکت به‌روز شد.`;
      setNotice(failed.length ? `${summary} ${failed.length} ردیف رد شد: ${failed.map((item) => `ردیف ${item.row}: ${item.message}`).join(" | ")}` : summary);
      await loadExercises(1, appliedQuery);
      setPage(1);
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }

  function downloadSample() {
    const text = "\uFEFFنام,آموزش,هدف,نوع ثبت,عضله اصلی,عضله‌های کمکی,رسانه\nاسکوات,پا به عرض شانه و بنشین,قدرت پا,وزنه و تکرار,چهارسر,,\n";
    const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "exercises-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  const visibleMuscles = muscles.filter((muscle) => {
    const needle = muscleQuery.trim();
    if (!needle) return true;
    return `${muscle.name_fa} ${muscle.name_en ?? ""} ${muscle.code}`.includes(needle);
  });

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex justify-center">
      <div className="w-full max-w-[1600px] grid grid-cols-1 gap-6 bg-[#F5F7FB] px-4 pb-6 pt-24 lg:grid-cols-[90px_1fr] lg:px-8 lg:py-6">
        <div>
          <Navbar />
        </div>
        <div className="min-w-0 py-3" dir="rtl">
          <div className="grid grid-cols-12 gap-6">
            <HeaderDashBoard title="حرکات" description="بانک حرکات پلتفرم" />
            {error ? <p className="col-span-12 rounded-3xl bg-red-50 px-6 py-4 text-sm text-red-700">{error}</p> : null}
            {notice ? <p className="col-span-12 rounded-3xl bg-green-50 px-6 py-4 text-sm text-green-800">{notice}</p> : null}

            <section className="col-span-12 rounded-3xl bg-white p-5 sm:p-7">
              <div className="flex flex-col gap-4 border-b border-[#EEF2F6] pb-5 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <h2 className="text-lg text-[#1F2937]">بانک حرکات</h2>
                  <p className="mt-1 text-sm text-[#6B7280]">{total.toLocaleString("fa-IR")} حرکت</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <form className="flex min-w-[240px] flex-1 gap-2" onSubmit={(event) => { event.preventDefault(); setPage(1); setAppliedQuery(query.trim()); }}>
                    <input className={control} aria-label="جستجوی حرکت" placeholder="جستجوی نام" value={query} onChange={(event) => setQuery(event.target.value)} />
                    <button type="submit" className="h-12 shrink-0 rounded-2xl bg-[#F3F4F6] px-4 text-sm text-[#374151]">جستجو</button>
                  </form>
                  <button type="button" className="h-12 rounded-2xl bg-[#007BFF] px-4 text-sm text-white" onClick={beginCreate}>حرکت تازه</button>
                  <label className="flex h-12 cursor-pointer items-center rounded-2xl border border-[#E6EAF0] bg-white px-4 text-sm text-[#374151]">
                    ورود فایل
                    <input className="hidden" type="file" accept=".csv,.txt,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={importFile} disabled={busy} />
                  </label>
                  <button type="button" className="h-12 rounded-2xl border border-[#E6EAF0] bg-white px-4 text-sm text-[#374151]" onClick={downloadSample}>نمونه</button>
                </div>
              </div>

              {loading ? <p className="py-10 text-center text-sm text-[#6B7280]">در حال خواندن بانک...</p> : null}
              {!loading && exercises.length === 0 ? <p className="py-10 text-center text-sm text-[#6B7280]">حرکتی با این نام نیست.</p> : null}
              <ul className="divide-y divide-[#EEF2F6]">
                {exercises.map((exercise) => {
                  const primary = (exercise.muscles ?? []).find((muscle) => muscle.involvement === "primary");
                  const image = (exercise.media ?? []).find((item) => item.media_type === "image" && item.path);
                  const tracking = TRACKING.find((item) => item.value === exercise.tracking_type)?.label || exercise.tracking_type;
                  return (
                    <li key={exercise.id} className="flex items-center gap-4 py-4">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-[#F5F7FB]">
                        {image ? <img src={mediaUrl(image.path)} alt="" className="h-full w-full object-cover" /> : null}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-[#1F2937]">{exercise.name}</p>
                        <p className="mt-1 truncate text-xs text-[#6B7280]">{primary?.name_fa || "بدون عضله"} · {tracking} · {(exercise.media ?? []).length} رسانه</p>
                      </div>
                      <span className={`hidden shrink-0 rounded-full px-3 py-1 text-xs sm:inline ${exercise.status === "archived" ? "bg-[#FFF4E5] text-[#B45309]" : "bg-[#E8F7EF] text-[#16845A]"}`}>
                        {exercise.status === "archived" ? "بایگانی" : "فعال"}
                      </span>
                      <div className="flex shrink-0 gap-2">
                        <button type="button" className="rounded-2xl bg-[#F5F7FB] px-3 py-2 text-xs text-[#007BFF]" onClick={() => edit(exercise)}>ویرایش</button>
                        {exercise.status === "archived" ? (
                          <button type="button" className="rounded-2xl bg-[#F5F7FB] px-3 py-2 text-xs text-[#16845A]" disabled={busy} onClick={() => restore(exercise)}>فعال</button>
                        ) : (
                          <button type="button" className="rounded-2xl bg-[#F5F7FB] px-3 py-2 text-xs text-red-600" disabled={busy} onClick={() => archive(exercise)}>بایگانی</button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-2 flex items-center justify-between border-t border-[#EEF2F6] pt-4">
                <button type="button" className="rounded-2xl bg-[#F3F4F6] px-4 py-2 text-sm disabled:opacity-40" disabled={page <= 1 || busy} onClick={() => setPage((current) => Math.max(1, current - 1))}>قبلی</button>
                <span className="text-sm text-[#6B7280]">صفحه {page.toLocaleString("fa-IR")}</span>
                <button type="button" className="rounded-2xl bg-[#F3F4F6] px-4 py-2 text-sm disabled:opacity-40" disabled={page * 30 >= total || busy} onClick={() => setPage((current) => current + 1)}>بعدی</button>
              </div>
            </section>
          </div>
        </div>
      </div>

      {open ? (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-slate-900/45 p-3 sm:items-center" onMouseDown={(event) => { if (event.target === event.currentTarget) closeEditor(); }}>
          <form role="dialog" aria-modal="true" aria-labelledby="exercise-editor-title" className="flex max-h-[min(92vh,860px)] w-full max-w-4xl flex-col overflow-hidden rounded-3xl bg-white shadow-xl" dir="rtl" onSubmit={save}>
            <div className="flex items-start justify-between gap-4 border-b border-[#EEF2F6] px-6 py-5">
              <div>
                <h2 id="exercise-editor-title" className="text-lg text-[#1F2937]">{form.id ? "ویرایش حرکت" : "حرکت تازه"}</h2>
                <p className="mt-1 text-sm text-[#6B7280]">عکس و گیف تا ۸ مگابایت. فیلم mp4 یا webm تا ۳۰ مگابایت.</p>
              </div>
              <button type="button" className="rounded-2xl px-3 py-2 text-sm text-[#6B7280]" onClick={closeEditor}>بستن</button>
            </div>
            <div className="grid gap-6 overflow-y-auto px-6 py-5 md:grid-cols-2">
              <div className="grid content-start gap-4">
                <input className={control} aria-label="نام حرکت" placeholder="نام حرکت" value={form.name} required onChange={(event) => setForm({ ...form, name: event.target.value })} />
                <textarea className={`${control} min-h-32`} aria-label="آموزش" placeholder="آموزش حرکت" value={form.instructions} required onChange={(event) => setForm({ ...form, instructions: event.target.value })} />
                <input className={control} aria-label="هدف" placeholder="هدف حرکت" value={form.goal} required onChange={(event) => setForm({ ...form, goal: event.target.value })} />
                <select className={control} aria-label="نوع ثبت" value={form.tracking_type} onChange={(event) => setForm({ ...form, tracking_type: event.target.value })}>
                  {TRACKING.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
                {form.media.length > 0 ? (
                  <div className="grid grid-cols-3 gap-2">
                    {form.media.map((item) => (
                      <div key={item.id ?? item.path} className="overflow-hidden rounded-2xl bg-[#F5F7FB]">
                        {item.media_type === "video" ? (
                          <video src={mediaUrl(item.path)} className="h-20 w-full bg-black" />
                        ) : (
                          <img src={mediaUrl(item.path)} alt="" className="h-20 w-full object-cover" />
                        )}
                        <button type="button" className="w-full py-1 text-xs text-red-600" onClick={() => setForm({ ...form, media: form.media.filter((media) => media !== item) })}>برداشتن</button>
                      </div>
                    ))}
                  </div>
                ) : null}
                <input key={fileKey} className={control} aria-label="فایل آموزشی" type="file" accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []))} />
                {files.length > 0 ? <p className="text-xs text-[#6B7280]">{files.map((file) => file.name).join("، ")}</p> : null}
              </div>
              <div className="grid content-start gap-3">
                <input className={control} aria-label="جستجوی عضله" placeholder="جستجوی عضله" value={muscleQuery} onChange={(event) => setMuscleQuery(event.target.value)} />
                <div className="max-h-80 space-y-2 overflow-auto rounded-2xl bg-[#F5F7FB] p-3">
                  {visibleMuscles.length === 0 ? <p className="text-sm text-[#9CA3AF]">عضله‌ای برای انتخاب نیست.</p> : null}
                  {visibleMuscles.map((muscle) => (
                    <div key={muscle.id} className="flex items-center justify-between gap-2">
                      <span className="text-sm text-[#374151]">{muscle.name_fa}</span>
                      <span className="flex gap-1">
                        <button type="button" className={`rounded-full px-3 py-1 text-xs ${form.roles[muscle.id] === "primary" ? "bg-[#007BFF] text-white" : "bg-white text-[#4B5563]"}`} onClick={() => setRole(muscle.id, form.roles[muscle.id] === "primary" ? null : "primary")}>اصلی</button>
                        <button type="button" className={`rounded-full px-3 py-1 text-xs ${form.roles[muscle.id] === "secondary" ? "bg-[#111827] text-white" : "bg-white text-[#4B5563]"}`} onClick={() => setRole(muscle.id, form.roles[muscle.id] === "secondary" ? null : "secondary")}>کمکی</button>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 border-t border-[#EEF2F6] px-6 py-4">
              <button type="button" className="rounded-2xl bg-[#F3F4F6] px-5 py-2.5 text-sm text-[#4B5563]" onClick={closeEditor}>انصراف</button>
              <button type="submit" className="rounded-2xl bg-[#007BFF] px-5 py-2.5 text-sm text-white disabled:opacity-50" disabled={busy}>{form.id ? "ذخیره ویرایش" : "افزودن حرکت"}</button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
