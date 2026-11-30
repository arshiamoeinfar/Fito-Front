import { CircularProgressbar, buildStyles } from "react-circular-progressbar";
import PreviewNote from "../PreviewNote/PreviewNote";
import {
  Scale,
  Ruler,
  StretchHorizontal,
  Shirt,
  PersonStanding,
  Dumbbell,
  BicepsFlexed,
  ClipboardList,
  CalendarDays,
  CalendarCheck,
  MessageCircle,
  Users,
  Flame,
  Drumstick,
  Wheat,
  Droplets,
  Moon,
  HeartPulse,
  Footprints,
  UtensilsCrossed,
  Trophy,
  TrendingUp,
  Gauge,
  Percent,
  Camera,
  Target,
  Clock,
  Activity,
} from "lucide-react";

const LUCIDE_ICONS = {
  weight: Scale,
  height: Ruler,
  waist: StretchHorizontal,
  chest: Shirt,
  hip: PersonStanding,
  neck: PersonStanding,
  arm: BicepsFlexed,
  thigh: BicepsFlexed,
  muscle: BicepsFlexed,
  workout: Dumbbell,
  program: ClipboardList,
  trainingDay: CalendarDays,
  sessions: CalendarCheck,
  feedback: MessageCircle,
  students: Users,
  calories: Flame,
  protein: Drumstick,
  carbs: Wheat,
  bodyFat: Percent,
  water: Droplets,
  sleep: Moon,
  heart: HeartPulse,
  steps: Footprints,
  meals: UtensilsCrossed,
  records: Trophy,
  progress: TrendingUp,
  bmi: Gauge,
  capacity: Gauge,
  photos: Camera,
  target: Target,
  clock: Clock,
  chart: Activity,
};

const TOPIC_COLORS = {
  weight: ["#2563EB", "#DBEAFE"],
  height: ["#0D9488", "#CCFBF1"],
  waist: ["#65A30D", "#ECFCCB"],
  chest: ["#4338CA", "#C7D2FE"],
  hip: ["#475569", "#F1F5F9"],
  neck: ["#475569", "#F1F5F9"],
  arm: ["#9333EA", "#F3E8FF"],
  thigh: ["#9333EA", "#F3E8FF"],
  muscle: ["#C026D3", "#FAE8FF"],
  workout: ["#DC2626", "#FEE2E2"],
  program: ["#7C3AED", "#EDE9FE"],
  trainingDay: ["#059669", "#D1FAE5"],
  sessions: ["#0891B2", "#CFFAFE"],
  feedback: ["#DB2777", "#FCE7F3"],
  students: ["#4F46E5", "#E0E7FF"],
  calories: ["#EA580C", "#FFEDD5"],
  protein: ["#E11D48", "#FFE4E6"],
  carbs: ["#CA8A04", "#FEF9C3"],
  bodyFat: ["#0369A1", "#E0F2FE"],
  water: ["#0284C7", "#BAE6FD"],
  sleep: ["#6D28D9", "#DDD6FE"],
  heart: ["#BE123C", "#FECDD3"],
  steps: ["#B45309", "#FEF3C7"],
  meals: ["#9A3412", "#FFF7ED"],
  records: ["#A16207", "#FDE68A"],
  progress: ["#047857", "#A7F3D0"],
  bmi: ["#1D4ED8", "#BFDBFE"],
  capacity: ["#16A34A", "#DCFCE7"],
  photos: ["#A21CAF", "#F5D0FE"],
  target: ["#B91C1C", "#FECACA"],
  clock: ["#334155", "#E2E8F0"],
  chart: ["#6BAF41", "#E9FFDB"],
};

function resolveIconKey(icon, title) {
  if (icon && LUCIDE_ICONS[icon]) return icon;
  const t = String(title || "").trim();
  const lower = t.toLowerCase();
  if (!t) return "chart";
  if (t.includes("شاگرد") || lower.includes("student") || lower.includes("athlete")) return "students";
  if (t.includes("ظرفیت") || lower.includes("capacity")) return "capacity";
  if (t.includes("برنامه") || lower.includes("program") || lower.includes("plan")) return "program";
  if (t.includes("حرکت") || lower.includes("exercise")) return "workout";
  if (t.includes("قدم") || t.includes("گام") || lower.includes("step")) return "steps";
  if (t.includes("جلسه") || lower.includes("session")) return "sessions";
  if (t.includes("بازخورد") || lower.includes("feedback")) return "feedback";
  if (t.includes("وزن") || lower.includes("weight")) return "weight";
  if (t.includes("روز") || lower.includes("day")) return "trainingDay";
  if (t.includes("قد") || lower.includes("height")) return "height";
  if (t.includes("کمر") || lower.includes("waist")) return "waist";
  if (t.includes("سینه") || lower.includes("chest")) return "chest";
  if (t.includes("باسن") || lower.includes("hip")) return "hip";
  if (t.includes("گردن") || lower.includes("neck")) return "neck";
  if (t.includes("بازو") || lower.includes("arm")) return "arm";
  if (t.includes("ران") || lower.includes("thigh")) return "thigh";
  if (t.includes("عضله") || lower.includes("muscle")) return "muscle";
  if (t.includes("تمرین") || t.includes("ورزش") || lower.includes("workout")) return "workout";
  if (t.includes("کالری") || lower.includes("calor")) return "calories";
  if (t.includes("پروتئین") || lower.includes("protein")) return "protein";
  if (t.includes("کربوهیدرات") || lower.includes("carb")) return "carbs";
  if (t.includes("چربی") || lower.includes("fat")) return "bodyFat";
  if (t.includes("آب") || lower.includes("water")) return "water";
  if (t.includes("خواب") || lower.includes("sleep")) return "sleep";
  if (t.includes("ضربان") || t.includes("قلب") || lower.includes("heart")) return "heart";
  if (t.includes("غذا") || t.includes("وعده") || t.includes("تغذیه") || lower.includes("meal")) return "meals";
  if (t.includes("رکورد") || lower.includes("record")) return "records";
  if (t.includes("پیشرفت") || lower.includes("progress")) return "progress";
  if (t.includes("شاخص") || lower.includes("bmi")) return "bmi";
  if (t.includes("عکس") || lower.includes("photo")) return "photos";
  if (t.includes("هدف") || lower.includes("target") || lower.includes("goal")) return "target";
  if (t.includes("زمان") || t.includes("مدت") || lower.includes("time") || lower.includes("duration")) return "clock";
  return "chart";
}

function StatIcon({ name, className = "h-6 w-6" }) {
  const Icon = LUCIDE_ICONS[name] || Activity;
  return <Icon className={className} strokeWidth={2} aria-hidden="true" />;
}

export default function StatCard({
  title,
  value,
  img,
  icon,
  type = "image",
  progress = 50,
  color,
  colorBg,
  preview = false,
}) {
  const iconKey = resolveIconKey(icon, title);
  const topicColor = TOPIC_COLORS[iconKey] || TOPIC_COLORS.chart;
  const finalColor = color || topicColor[0];
  const finalColorBg = colorBg || topicColor[1];

  return (
    <div className={`bg-white rounded-[28px] flex items-center ${preview ? "min-h-23 py-2" : "h-23"}`}>
      <div className="flex mr-3">
        {type === "circle" ? (
          <div className="relative w-13 h-13 shrink-0 flex items-center justify-center">
            <CircularProgressbar
              value={progress}
              text=""
              strokeWidth={20}
              styles={buildStyles({
                pathColor: finalColor,
                trailColor: finalColorBg,
                strokeLinecap: "round",
              })}
            />
            <span className="absolute inset-0 flex items-center justify-center" style={{ color: finalColor }}>
              <StatIcon name={iconKey} className="h-5 w-5" />
            </span>
          </div>
        ) : iconKey !== "chart" || !img ? (
          <span
            className="w-13 h-13 shrink-0 flex items-center justify-center rounded-2xl"
            style={{ backgroundColor: finalColorBg, color: finalColor }}
          >
            <StatIcon name={iconKey} className="h-6 w-6" />
          </span>
        ) : (
          <img src={img} alt={title} className="w-13 h-13 shrink-0 object-contain" />
        )}
        <div className="flex flex-col justify-center mr-3">
          <span className="text-lg text-[#6B6F77] font-medium">{value}</span>
          <p className="text-sm text-[#6B6F77] Modam-Medium">{title}</p>
          {preview ? <PreviewNote /> : null}
        </div>
      </div>
    </div>
  );
}
