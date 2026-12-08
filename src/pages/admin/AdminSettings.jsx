import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import Navbar from "../../Components/shared/Navbar/Navbar";
import HeaderDashBoard from "../../Components/DashBoardAuth/HeaderDashBoard/HeaderDashBoard";
import { api, ApiError } from "../../api/client";
import { useSession } from "../../api/session";

const fieldClass = "mt-2 w-full rounded-2xl border border-[#F0F2F5] bg-[#F5F7FB] px-4 py-3 text-sm text-[#4B5563] outline-none";

function errorText(caught) {
  if (!(caught instanceof ApiError)) {
    return "درخواست ناموفق بود.";
  }

  return caught.message;
}

export default function AdminSettings() {
  const { status, account, refresh } = useSession();

  if (status === "loading") {
    return <p className="p-8 text-sm text-[#6B6F77]">در حال بررسی حساب</p>;
  }

  if (status === "error") {
    return (
      <div className="p-8">
        <button type="button" className="rounded-xl bg-[#007BFF] px-5 py-3 text-sm text-white" onClick={() => refresh().catch(() => {})}>
          تلاش دوباره
        </button>
      </div>
    );
  }

  if (status !== "authenticated" || !account?.roles?.includes("platform_admin")) {
    return <Navigate to="/" replace />;
  }

  return <ProviderForm />;
}

function PaymentForm() {
  const [sandbox, setSandbox] = useState(true);
  const [gateways, setGateways] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(false);

  function apply(body) {
    setSandbox(Boolean(body.sandbox));
    setGateways((body.gateways ?? []).map((item) => ({
      code: item.code,
      label: item.label,
      placeholder: item.placeholder,
      active: Boolean(item.active),
      secret: "",
      secret_hint: item.secret_hint || null,
    })));
  }

  useEffect(() => {
    let alive = true;

    api("/api/v1/admin/payment-settings").then((body) => {
      if (alive && body) {
        apply(body);
      }
    }, (caught) => {
      if (alive) {
        setError(errorText(caught));
      }
    });

    return () => {
      alive = false;
    };
  }, []);

  function patchGateway(code, values) {
    setGateways((rows) => rows.map((row) => (row.code === code ? { ...row, ...values } : row)));
  }

  async function save(event) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);

    try {
      const saved = await api("/api/v1/admin/payment-settings", {
        method: "PUT",
        body: {
          sandbox,
          gateways: gateways.map((item) => ({
            code: item.code,
            active: item.active,
            secret: item.secret,
          })),
        },
      });
      apply(saved);
      setNotice(saved.sandbox ? "حالت آزمایشی ذخیره شد." : "درگاه‌های فعال ذخیره شدند.");
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="col-span-12 rounded-3xl bg-white p-7 text-right">
      <h2 className="text-base font-bold text-[#16324F]">درگاه پرداخت</h2>
      <p className="mt-2 text-sm leading-7 text-[#6B6F77]">
        چند درگاه می‌تواند همزمان فعال باشد. در حالت غیرآزمایشی خریدار یکی از درگاه‌های فعال را انتخاب می‌کند.
      </p>
      {sandbox ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-800">
          آزمایشی روشن است. خرید بدون بانک ثبت می‌شود.
        </p>
      ) : (
        <p className="mt-4 rounded-2xl bg-[#E8F7EF] px-4 py-3 text-sm leading-7 text-[#16845A]">
          غیرآزمایشی روشن است. پرداخت آزمایشی خاموش است و فقط درگاه‌های فعال استفاده می‌شوند.
        </p>
      )}
      {error ? <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-4 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</p> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={`rounded-full px-4 py-2 text-sm ${sandbox ? "bg-amber-100 text-amber-800" : "bg-[#F4F6F8] text-[#526070]"}`} onClick={() => setSandbox(true)}>
          آزمایشی
        </button>
        <button type="button" className={`rounded-full px-4 py-2 text-sm ${sandbox ? "bg-[#F4F6F8] text-[#526070]" : "bg-[#E8F7EF] text-[#16845A]"}`} onClick={() => setSandbox(false)}>
          غیرآزمایشی
        </button>
      </div>
      <div className="mt-4 grid gap-3">
        {gateways.map((item) => (
          <div key={item.code} className="rounded-2xl border border-[#EEF2F6] p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-medium text-[#16324F]">{item.label}</p>
              <button type="button" className={`rounded-full px-4 py-2 text-xs ${item.active ? "bg-[#E8F7EF] text-[#16845A]" : "bg-[#F4F6F8] text-[#526070]"}`} onClick={() => patchGateway(item.code, { active: !item.active })}>
                {item.active ? "فعال" : "خاموش"}
              </button>
            </div>
            <p className="mt-2 text-xs text-[#6B6F77]">{item.secret_hint ? `ذخیره شده با پایان ${item.secret_hint}` : "هنوز مقداری ذخیره نشده است."}</p>
            <input value={item.secret} onChange={(event) => patchGateway(item.code, { secret: event.target.value })} className={fieldClass} type="password" autoComplete="off" placeholder={item.secret_hint ? "خالی بماند تا مقدار قبلی بماند" : item.placeholder} dir="ltr" />
          </div>
        ))}
      </div>
      <button type="submit" disabled={pending} className="mt-5 rounded-2xl bg-[#007BFF] px-5 py-3 text-sm text-white disabled:opacity-60">
        ذخیره درگاه‌ها
      </button>
    </form>
  );
}

function SmsForm() {
  const [sandbox, setSandbox] = useState(true);
  const [templateId, setTemplateId] = useState("");
  const [parameterName, setParameterName] = useState("CODE");
  const [apiKey, setApiKey] = useState("");
  const [hint, setHint] = useState(null);
  const [acceptsFixedCode, setAcceptsFixedCode] = useState(true);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    api("/api/v1/admin/sms-settings").then((body) => {
      if (!active || !body) {
        return;
      }

      setSandbox(Boolean(body.sandbox));
      setAcceptsFixedCode(Boolean(body.accepts_fixed_code));
      setTemplateId(body.template_id == null ? "" : String(body.template_id));
      setParameterName(body.parameter_name || "CODE");
      setHint(body.key_hint || null);
    }, (caught) => {
      if (active) {
        setError(errorText(caught));
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function save(event) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);

    try {
      const saved = await api("/api/v1/admin/sms-settings", {
        method: "PUT",
        body: {
          sandbox,
          template_id: templateId.trim() === "" ? null : Number(templateId),
          parameter_name: parameterName.trim() || "CODE",
          api_key: apiKey,
        },
      });
      setSandbox(Boolean(saved.sandbox));
      setAcceptsFixedCode(Boolean(saved.accepts_fixed_code));
      setTemplateId(saved.template_id == null ? "" : String(saved.template_id));
      setParameterName(saved.parameter_name || "CODE");
      setHint(saved.key_hint || null);
      setApiKey("");
      setNotice(saved.sandbox ? "حالت آزمایشی ذخیره شد." : "حالت غیرآزمایشی ذخیره شد.");
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={save} className="col-span-12 rounded-3xl bg-white p-7 text-right">
      <h2 className="text-base font-bold text-[#16324F]">ورود با پیامک</h2>
      <p className="mt-2 text-sm leading-7 text-[#6B6F77]">
        این کلید برای ورود ورزشکار، مربی و مدیر، ثبت‌نام و قبول دعوت استفاده می‌شود.
      </p>
      {sandbox ? (
        <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-800">
          آزمایشی روشن است و پیامکی ارسال نمی‌شود.
          {acceptsFixedCode ? " کد ۱۲۳۴۵ قبول می‌شود." : ""}
          {" "}
          برای ارسال پیامک، غیرآزمایشی را انتخاب کن، کلید و شناسه قالب را بگذار و ذخیره کن.
        </p>
      ) : (
        <p className="mt-4 rounded-2xl bg-[#E8F7EF] px-4 py-3 text-sm leading-7 text-[#16845A]">
          غیرآزمایشی روشن است. کد پنج‌رقمی تصادفی از sms.ir می‌رود و ۱۲۳۴۵ دیگر قبول نیست.
        </p>
      )}
      {error ? <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mt-4 rounded-2xl bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</p> : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={`rounded-full px-4 py-2 text-sm ${sandbox ? "bg-amber-100 text-amber-800" : "bg-[#F4F6F8] text-[#526070]"}`} onClick={() => setSandbox(true)}>
          آزمایشی
        </button>
        <button type="button" className={`rounded-full px-4 py-2 text-sm ${sandbox ? "bg-[#F4F6F8] text-[#526070]" : "bg-[#E8F7EF] text-[#16845A]"}`} onClick={() => setSandbox(false)}>
          غیرآزمایشی
        </button>
      </div>
      <p className="mt-4 text-sm text-[#6B6F77]">
        {hint ? `کلید ذخیره شده با پایان ${hint}` : "هنوز کلید sms.ir ذخیره نشده است."}
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <label className="text-sm text-[#6B6F77]">
          شناسه قالب
          <input value={templateId} onChange={(event) => setTemplateId(event.target.value)} className={fieldClass} inputMode="numeric" placeholder="100000" dir="ltr" />
        </label>
        <label className="text-sm text-[#6B6F77]">
          نام پارامتر قالب
          <input value={parameterName} onChange={(event) => setParameterName(event.target.value)} className={fieldClass} placeholder="CODE" dir="ltr" />
        </label>
        <label className="text-sm text-[#6B6F77] md:col-span-2">
          API Key
          <input value={apiKey} onChange={(event) => setApiKey(event.target.value)} className={fieldClass} type="password" autoComplete="off" placeholder={hint ? "خالی بماند تا کلید قبلی بماند" : "کلید پنل sms.ir"} dir="ltr" />
        </label>
      </div>
      <button type="submit" disabled={pending} className="mt-5 rounded-2xl bg-[#007BFF] px-5 py-3 text-sm text-white disabled:opacity-60">
        ذخیره پیامک
      </button>
    </form>
  );
}

function ProviderForm() {
  const [provider, setProvider] = useState("openai");
  const [modelName, setModelName] = useState("");
  const [baseUrl, setBaseUrl] = useState("");
  const [apiKey, setApiKey] = useState("");
  const [hint, setHint] = useState(null);
  const [configured, setConfigured] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let active = true;

    api("/api/v1/admin/ai-provider").then((body) => {
      if (!active || !body) {
        return;
      }

      setConfigured(Boolean(body.configured));
      setProvider(body.provider || "openai");
      setModelName(body.model_name || "");
      setBaseUrl(body.base_url || "");
      setHint(body.key_hint || null);
    }, (caught) => {
      if (active) {
        setError(errorText(caught));
      }
    });

    return () => {
      active = false;
    };
  }, []);

  async function save(event) {
    event.preventDefault();
    setError(null);
    setNotice(null);
    setPending(true);

    try {
      const saved = await api("/api/v1/admin/ai-provider", {
        method: "PUT",
        body: {
          provider,
          model_name: modelName,
          base_url: baseUrl,
          api_key: apiKey,
        },
      });
      setConfigured(Boolean(saved.configured));
      setBaseUrl(saved.base_url || "");
      setHint(saved.key_hint || null);
      setApiKey("");
      setNotice("اتصال مدل ذخیره شد. دستیار از این آدرس و کلید استفاده می‌کند.");
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F5F7FB] flex justify-center">
      <div className="w-full max-w-[1600px] grid grid-cols-1 gap-6 bg-[#F5F7FB] px-4 pb-6 pt-24 lg:grid-cols-[90px_1fr] lg:px-8 lg:py-6">
        <div>
          <Navbar />
        </div>
        <div className="min-w-0 py-3">
          <div className="grid grid-cols-12 gap-6" dir="rtl">
            <HeaderDashBoard title="تنظیمات" description="مدل دستیار، درگاه پرداخت و ورود با پیامک" />
            {error ? <p className="col-span-12 rounded-3xl bg-red-50 px-6 py-4 text-sm text-red-700">{error}</p> : null}
            {notice ? <p className="col-span-12 rounded-3xl bg-green-50 px-6 py-4 text-sm text-green-700">{notice}</p> : null}
            <form onSubmit={save} className="col-span-12 rounded-3xl bg-white p-7 text-right">
              <p className="text-sm text-[#6B6F77]">
                {configured ? `کلید ذخیره شده با پایان ${hint || "—"}` : "هنوز مدلی وصل نشده است."}
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm text-[#6B6F77]">
                  ارائه‌دهنده
                  <select value={provider} onChange={(event) => setProvider(event.target.value)} className={fieldClass}>
                    <option value="openai">OpenAI و سازگار با آن</option>
                    <option value="anthropic">Anthropic</option>
                  </select>
                </label>
                <label className="text-sm text-[#6B6F77]">
                  نام مدل
                  <input value={modelName} onChange={(event) => setModelName(event.target.value)} className={fieldClass} placeholder="gpt-4o-mini" required />
                </label>
                <label className="text-sm text-[#6B6F77] md:col-span-2">
                  Base API URL
                  <input value={baseUrl} onChange={(event) => setBaseUrl(event.target.value)} className={fieldClass} placeholder="https://api.openai.com/v1" dir="ltr" />
                </label>
                <label className="text-sm text-[#6B6F77] md:col-span-2">
                  API Key
                  <input value={apiKey} onChange={(event) => setApiKey(event.target.value)} className={fieldClass} type="password" autoComplete="off" placeholder={configured ? "خالی بماند تا کلید قبلی بماند" : "کلید API"} dir="ltr" />
                </label>
              </div>
              <button type="submit" disabled={pending || modelName.trim() === ""} className="mt-5 rounded-2xl bg-[#007BFF] px-5 py-3 text-sm text-white disabled:opacity-60">
                ذخیره اتصال
              </button>
            </form>
            <PaymentForm />
            <SmsForm />
          </div>
        </div>
      </div>
    </div>
  );
}
