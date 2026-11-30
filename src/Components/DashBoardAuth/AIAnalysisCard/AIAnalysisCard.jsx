import React, { useMemo } from "react";
import ImageAi from "../../../assets/imges/image 20.png"
import ImgAiAnswer from "../../../assets/imges/Frame 2147223398.png"
import RectangleAnswer from "../../../assets/imges/Rectangle 17837.png"

function num(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function fa(value, digits = 1) {
  if (value === null || value === undefined || value === "") return "—";
  const number = Number(value);
  if (Number.isNaN(number)) return String(value);
  return number.toLocaleString("fa-IR", { maximumFractionDigits: digits });
}

function dayLabel(value) {
  if (!value) return "ثبت نشده";
  const date = new Date(String(value));
  if (Number.isNaN(date.getTime())) return "ثبت نشده";
  return new Intl.DateTimeFormat("fa-IR", { year: "numeric", month: "long", day: "numeric" }).format(date);
}

function metricDelta(before, after, key) {
  const left = num(before?.metrics?.[key]);
  const right = num(after?.metrics?.[key]);
  if (left === null || right === null) return null;
  return Math.round((right - left) * 10) / 10;
}

function movementText(delta, name, unit) {
  if (delta === null) return "";
  if (Math.abs(delta) < 0.05) return `${name} ثابت مانده است`;
  return `${name} ${fa(Math.abs(delta))} ${unit} ${delta > 0 ? "بیشتر" : "کمتر"} شده است`;
}

export function buildAiAnalysisText(latestObs, previousObs) {
  if (!latestObs) return "هنوز اندازه بدنی ثبت نشده است. از دکمه ثبت و گزارش، وزن و چربی را وارد کن.";
  if (!previousObs || previousObs === latestObs) return "آخرین اندازه‌ها ثبت شده‌اند. با ثبت بعدی، روند تغییر اینجا دیده می‌شود.";
  const fatDelta = metricDelta(previousObs, latestObs, "body_fat_percent");
  const muscleDelta = metricDelta(previousObs, latestObs, "muscle_mass_kg");
  const parts = [
    movementText(metricDelta(previousObs, latestObs, "weight_kg"), "وزن", "کیلوگرم"),
    movementText(fatDelta, "چربی", "درصد"),
    movementText(muscleDelta, "عضله", "کیلوگرم"),
    movementText(metricDelta(previousObs, latestObs, "waist_cm"), "دور کمر", "سانتی‌متر"),
    movementText(metricDelta(previousObs, latestObs, "chest_cm"), "دور سینه", "سانتی‌متر"),
  ].filter(Boolean);
  if (!parts.length) return "آخرین اندازه‌ها ثبت شده‌اند. با ثبت بعدی، روند تغییر اینجا دیده می‌شود.";
  let conclusion = "";
  if (fatDelta !== null && fatDelta < 0 && muscleDelta !== null && muscleDelta > 0) conclusion = " چربی کم و عضله زیاد شده است.";
  else if (fatDelta !== null && fatDelta > 0) conclusion = " چربی بیشتر شده است.";
  else if (muscleDelta !== null && muscleDelta < 0) conclusion = " توده عضله کمتر شده است.";
  return `از ${dayLabel(previousObs.measured_at)} تا ${dayLabel(latestObs.measured_at)}، ${parts.join("، ")}.${conclusion}`;
}

export default function AIAnalysisCard({ text, observations, latestObs, previousObs }) {
  const realText = useMemo(() => {
    if (text) return text;
    if (latestObs || previousObs) return buildAiAnalysisText(latestObs, previousObs);
    if (observations && observations.length > 0) {
      const ordered = [...observations].sort((a, b) => new Date(a.measured_at) - new Date(b.measured_at));
      return buildAiAnalysisText(ordered.at(-1) ?? null, ordered.length > 1 ? ordered.at(-2) : null);
    }
    return "هنوز اندازه بدنی ثبت نشده است. از دکمه ثبت و گزارش، وزن و چربی را وارد کن.";
  }, [text, observations, latestObs, previousObs]);

  return (
    <div className="bg-[#007BFF] rounded-[32px] p-5 h-full relative overflow-hidden">
      <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
        <img className="size-28 shrink-0 sm:size-60" src={ImageAi} alt="" />

        <div className="flex-col mr-3 mt-8">
          <h1 className="text-3xl text-white">تحلیل هوشمند</h1>
          <h3 className="text-white font-primary-light">بر اساس اخرین داده های شما</h3>
          <div className="flex justify-center items-center gap-3">
            <img className="w-3 h-15" src={RectangleAnswer} alt="" />
            <p className="text-white font-primary-ExtraLight my-4">{realText}</p>
          </div>
          <img className="w-full max-w-80" src={ImgAiAnswer} alt="" />
        </div>
      </div>
    </div>
  );
}
