import { useEffect, useState } from "react";
import Navbar from "../../Components/shared/Navbar/Navbar";
import HeaderDashBoard from "../../Components/DashBoardAuth/HeaderDashBoard/HeaderDashBoard";
import { api, ApiError } from "../../api/client";
import { KindBars, TokenSplit } from "../../Components/commerce/UsageVisuals";

const KINDS = [
  ["chat", "گفتگو"],
  ["workout_program", "برنامه تمرین"],
  ["meal_plan", "برنامه غذا"],
  ["body_analysis", "تحلیل بدن"],
  ["progress_review", "مرور پیشرفت"],
];

const EMPTY = Object.fromEntries(KINDS.map(([kind]) => [kind, { credits: "", max_output_tokens: "" }]));
const EMPTY_PACK = { audience: "coach", name: "", credits: "", price_irr: "", is_sellable: true };
const field = "w-full min-w-0 rounded-2xl border border-[#E6EAF0] px-3 py-2 text-sm outline-none focus:border-[#007BFF]";

export default function AdminCredit() {
  const [bundle, setBundle] = useState("");
  const [ceiling, setCeiling] = useState("");
  const [usdt, setUsdt] = useState("");
  const [tetherRate, setTetherRate] = useState("");
  const [stockLeft, setStockLeft] = useState(null);
  const [weights, setWeights] = useState(EMPTY);
  const [usage, setUsage] = useState(null);
  const [packs, setPacks] = useState([]);
  const [pack, setPack] = useState(EMPTY_PACK);
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  function load() {
    return api("/api/v1/admin/credits").then((body) => {
      setBundle(body.policy?.tokens_per_credit ?? "");
      setCeiling(body.policy?.platform_token_ceiling ?? "");
      setUsdt(body.policy?.usdt_per_credit ?? "");
      setTetherRate(body.policy?.rial_per_usdt ?? "");
      setStockLeft(body.policy?.remaining_credits ?? null);
      const next = { ...EMPTY };
      (body.weights ?? []).forEach((row) => {
        next[row.kind] = { credits: row.credits, max_output_tokens: row.max_output_tokens };
      });
      setWeights(next);
      setUsage(body.usage ?? null);
      setPacks(Array.isArray(body.packs) ? body.packs : []);
    }).catch((caught) => setNotice(caught instanceof ApiError ? caught.message : "خواندن تنظیم کردیت ناموفق بود."));
  }

  useEffect(() => {
    load();
  }, []);

  async function savePolicy(event) {
    event.preventDefault();
    const rows = KINDS
      .map(([kind]) => weights[kind])
      .map((row, index) => ({ kind: KINDS[index][0], credits: Number(row.credits), max_output_tokens: Number(row.max_output_tokens) }))
      .filter((row) => row.credits > 0 && row.max_output_tokens > 0);
    setBusy(true);
    try {
      await api("/api/v1/admin/credits", {
        method: "PUT",
        body: {
          tokens_per_credit: bundle === "" ? null : Number(bundle),
          platform_token_ceiling: ceiling === "" ? null : Number(ceiling),
          usdt_per_credit: usdt === "" ? null : Number(usdt),
          rial_per_usdt: tetherRate === "" ? null : Number(tetherRate),
          weights: rows,
        },
      });
      setNotice("سیاست کردیت ذخیره شد.");
      await load();
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "ذخیره سیاست ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function savePack(event) {
    event.preventDefault();
    setBusy(true);
    try {
      await api("/api/v1/admin/credit-packs", {
        method: "POST",
        body: { ...pack, credits: Number(pack.credits), price_irr: Number(pack.price_irr) },
      });
      setNotice("بسته کردیت ذخیره شد.");
      setPack(EMPTY_PACK);
      await load();
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "ثبت بسته ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  async function togglePack(item) {
    setBusy(true);
    try {
      await api("/api/v1/admin/credit-packs", {
        method: "POST",
        body: { ...item, is_sellable: !item.is_sellable },
      });
      await load();
    } catch (caught) {
      setNotice(caught instanceof ApiError ? caught.message : "تغییر وضعیت بسته ناموفق بود.");
    } finally {
      setBusy(false);
    }
  }

  const samplePrice = usdt && tetherRate ? Math.round(100 * Number(usdt) * Number(tetherRate)) : null;

  return (
    <div className="flex min-h-screen justify-center bg-[#F5F7FB]">
      <div className="grid w-full max-w-[1600px] grid-cols-1 gap-6 bg-[#F5F7FB] px-3 pb-8 pt-24 sm:px-4 lg:grid-cols-[90px_minmax(0,1fr)] lg:px-8 lg:py-6">
        <div>
          <Navbar />
        </div>
        <main className="flex min-w-0 flex-col gap-4 py-1 lg:py-3" dir="rtl">
          <HeaderDashBoard title="کردیت و مصرف" description="یک کردیت یعنی یک استفاده عادی، نه یک توکن خام. سقف قرارداد را از پنل شرکت هوش مصنوعی وارد می‌کنی." />
          {notice ? <p className="rounded-2xl bg-white px-4 py-3 text-sm text-[#243142]">{notice}</p> : null}
          {ceiling === "" || ceiling === null ? (
            <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">سقف توکن قرارداد خالی است. تا وقتی عددی نگذاری، فروش پلن مسدود نمی‌شود.</p>
          ) : null}

          <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="موجودی قابل فروش" value={stockLeft == null ? "سقف خالی است" : `${money(stockLeft)} کردیت`} />
            <Stat label="کردیت مصرف‌شده" value={money(usage?.credits_used)} />
            <Stat label="فروش پرداخت‌شده" value={`${money(usage?.paid_irr)} ریال`} />
            <Stat label="توکن واقعی" value={money((Number(usage?.tokens?.prompt) || 0) + (Number(usage?.tokens?.completion) || 0))} />
          </section>

          <form onSubmit={savePolicy} className="grid min-w-0 gap-4 rounded-3xl bg-white p-4 sm:p-6">
            <h2 className="text-base font-bold text-[#16324F]">سیاست کردیت</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="توکن داخل هر کردیت">
                <input className={field} value={bundle} onChange={(event) => setBundle(event.target.value)} inputMode="numeric" />
              </Field>
              <Field label="سقف توکن قرارداد">
                <input className={field} value={ceiling} onChange={(event) => setCeiling(event.target.value)} inputMode="numeric" />
              </Field>
              <Field label="قیمت هر کردیت به تتر">
                <input className={field} value={usdt} onChange={(event) => setUsdt(event.target.value)} inputMode="decimal" />
              </Field>
              <Field label="نرخ هر تتر به ریال">
                <input className={field} value={tetherRate} onChange={(event) => setTetherRate(event.target.value)} inputMode="numeric" />
              </Field>
            </div>
            <p className="text-sm leading-7 text-[#4B5563]">
              صد کردیت با این نرخ {samplePrice == null ? "—" : `${money(samplePrice)} ریال`} می‌شود. خریدهای قبلی همان مبلغ پرداخت‌شده را نگه می‌دارند.
            </p>
            <div className="grid gap-3">
              {KINDS.map(([kind, label]) => (
                <div key={kind} className="grid gap-2 rounded-2xl border border-[#EEF2F6] p-3 sm:grid-cols-[minmax(0,1fr)_8.5rem_11rem] sm:items-end">
                  <span className="text-sm font-medium text-[#16324F]">{label}</span>
                  <Field label="کردیت">
                    <input className={field} value={weights[kind].credits} onChange={(event) => setWeights({ ...weights, [kind]: { ...weights[kind], credits: event.target.value } })} inputMode="numeric" />
                  </Field>
                  <Field label="حداکثر توکن خروجی">
                    <input className={field} value={weights[kind].max_output_tokens} onChange={(event) => setWeights({ ...weights, [kind]: { ...weights[kind], max_output_tokens: event.target.value } })} inputMode="numeric" />
                  </Field>
                </div>
              ))}
            </div>
            <button className="w-full rounded-full bg-[#007BFF] px-5 py-3 text-sm text-white disabled:opacity-60 sm:w-fit" type="submit" disabled={busy}>ذخیره سیاست</button>
          </form>

          <section className="grid min-w-0 gap-4 rounded-3xl bg-white p-4 sm:p-6">
            <h2 className="text-base font-bold text-[#16324F]">بسته‌های اضافه</h2>
            {packs.length === 0 ? (
              <p className="text-sm text-[#6B7280]">هنوز بسته‌ای ثبت نشده.</p>
            ) : (
              <ul className="grid gap-2">
                {packs.map((item) => (
                  <li key={item.id} className="flex flex-col gap-3 rounded-2xl border border-[#EEF2F6] px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#16324F]">{item.name}</p>
                      <p className="text-xs leading-6 text-[#526070]">
                        {item.audience === "athlete" ? "ورزشکار" : "مربی"} · {money(item.credits)} کردیت · {money(item.price_irr)} ریال
                      </p>
                    </div>
                    <button type="button" className={`w-full shrink-0 rounded-full px-4 py-2 text-xs sm:w-fit ${item.is_sellable ? "bg-[#E8F7EF] text-[#16845A]" : "bg-[#F4F6F8] text-[#526070]"}`} disabled={busy} onClick={() => togglePack(item)}>
                      {item.is_sellable ? "در فروش" : "متوقف"}
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={savePack} className="grid gap-3 sm:grid-cols-2">
              <input className={field} placeholder="نام بسته" value={pack.name} onChange={(event) => setPack({ ...pack, name: event.target.value })} required />
              <select className={field} value={pack.audience} onChange={(event) => setPack({ ...pack, audience: event.target.value })}>
                <option value="coach">مربی</option>
                <option value="athlete">ورزشکار</option>
              </select>
              <input className={field} placeholder="تعداد کردیت" value={pack.credits} onChange={(event) => setPack({ ...pack, credits: event.target.value })} inputMode="numeric" required />
              <input className={field} placeholder="قیمت ریال" value={pack.price_irr} onChange={(event) => setPack({ ...pack, price_irr: event.target.value })} inputMode="numeric" required />
              <button className="w-full rounded-full bg-[#16845A] px-5 py-3 text-sm text-white disabled:opacity-60 sm:w-fit" type="submit" disabled={busy}>ثبت بسته اضافه</button>
            </form>
          </section>

          <section className="grid min-w-0 gap-4 rounded-[28px] bg-white p-4 sm:p-6 lg:grid-cols-[minmax(0,16rem)_minmax(0,1fr)]">
            <div className="min-w-0">
              <p className="mb-3 text-sm text-[#6B7280]">توکن واقعی سامانه</p>
              <TokenSplit prompt={usage?.tokens?.prompt} completion={usage?.tokens?.completion} />
            </div>
            <div className="min-w-0">
              <p className="mb-3 text-sm text-[#6B7280]">مصرف به تفکیک نوع</p>
              <KindBars rows={usage?.by_kind ?? []} />
            </div>
          </section>

          <section className="grid min-w-0 gap-4 lg:grid-cols-2">
            <People title="مصرف مربی‌ها" rows={usage?.coaches ?? []} empty="هنوز مصرفی برای مربی ثبت نشده." />
            <People title="مصرف ورزشکارها" rows={usage?.athletes ?? []} empty="هنوز مصرفی برای ورزشکار ثبت نشده." />
          </section>
        </main>
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="grid min-w-0 gap-1 text-xs text-[#526070]">
      {label}
      {children}
    </label>
  );
}

function Stat({ label, value }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white px-4 py-3">
      <p className="text-xs text-[#6B7280]">{label}</p>
      <p className="mt-1 truncate text-sm font-semibold text-[#16324F]">{value}</p>
    </div>
  );
}

function People({ title, rows, empty }) {
  return (
    <section className="min-w-0 rounded-3xl bg-white p-4 sm:p-6">
      <h2 className="mb-3 text-base font-bold text-[#16324F]">{title}</h2>
      {rows.length === 0 ? <p className="text-sm text-[#6B7280]">{empty}</p> : (
        <ul className="grid gap-2">
          {rows.map((row) => (
            <li key={row.id} className="flex min-w-0 items-center justify-between gap-3 rounded-2xl bg-[#F5F7FB] px-3 py-2 text-sm">
              <span className="min-w-0 truncate text-[#16324F]">{row.name || `شناسه ${row.id}`}</span>
              <span className="shrink-0 text-[#526070]">{money(row.credits)} کردیت</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function money(value) {
  return Number(value || 0).toLocaleString("fa-IR");
}
