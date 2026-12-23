"use client";

import { useState } from "react";
import Link from "next/link";
import { Vazirmatn } from "next/font/google";
import FipLogo from "@/components/FipLogo";

const vazirmatn = Vazirmatn({
  subsets: ["arabic"],
  weight: ["400", "600", "700", "800"],
  display: "swap",
});

type GuideLang = "en" | "fa";

interface WorkflowItem {
  step: string;
  title: string;
  href: string;
  cta: string;
  desc: string;
}

interface MetricItem {
  term: string;
  tag: string;
  desc: string;
}

interface MethodologyItem {
  title: string;
  desc: string;
}

interface GuideCopy {
  eyebrow: string;
  heading: string;
  heroIntro: {
    beforeStrong1: string;
    strong1: string;
    between1And2: string;
    strong2: string;
    between2And3: string;
    strong3: string;
    afterStrong3: string;
  };
  ctaExplore: string;
  ctaFpl: string;
  ctaCompare: string;
  coreToolsTitle: string;
  coreToolsSub: string;
  stepPrefix: string;
  glossaryTitle: string;
  glossarySub: string;
  methodologyTitle: string;
  methodologySub: string;
  workflows: WorkflowItem[];
  metrics: MetricItem[];
  methodology: MethodologyItem[];
}

const COPY: Record<GuideLang, GuideCopy> = {
  en: {
    eyebrow: "Guide & Methodology",
    heading: "How FIP Works",
    heroIntro: {
      beforeStrong1: "",
      strong1: "FIP (Football Intelligence Platform)",
      between1And2:
        " is a data-first Premier League & FPL scouting platform powered by ",
      strong2: "FDL (Football Data Lab)",
      between2And3:
        ". Every percentile, radar axis, similarity score, and FPL projection is computed deterministically across ",
      strong3: "5 complete Premier League seasons (2022/23 – live 2026/27)",
      afterStrong3:
        " with automated matchday syncing — no black-box ratings or fabricated stats.",
    },
    ctaExplore: "Start Exploring →",
    ctaFpl: "Open FPL Hub",
    ctaCompare: "Try Cross-Season Compare",
    coreToolsTitle: "Core Tools",
    coreToolsSub:
      "Find → Inspect → Compare → Scout → Plan FPL → Evaluate Clubs",
    stepPrefix: "STEP",
    glossaryTitle: "Key Metrics Glossary",
    glossarySub:
      "Quick reference for the main stats shown across cards, radars, FPL Hub, and comparisons",
    methodologyTitle: "FDL Engine Methodology",
    methodologySub:
      "How FIP keeps rankings, similarity, and FPL projections fair, role-aware, and transparent",
    workflows: [
      {
        step: "01",
        title: "Explore Players",
        href: "/",
        cta: "Open Explore →",
        desc: "Filter 680+ live PL 26/27 players (2,900+ player-seasons across 5 seasons) by club, position, and role-aware per-90 metrics with smart position locking.",
      },
      {
        step: "02",
        title: "Player Profiles & 5-Season Trajectory",
        href: "/",
        cta: "Browse Profiles →",
        desc: "Inspect role-specific KPIs, 5-axis positional percentile radars, FDL Similar Players, Live FPL Intelligence + Next 5 Fixtures, shareable PNG cards, and 5-season career trajectory (22/23–26/27).",
      },
      {
        step: "03",
        title: "Cross-Season Compare",
        href: "/compare",
        cta: "Open Compare →",
        desc: "Overlay any two compatible players within the same season or across all 5 seasons (22/23 to 26/27) — ideal for tracking progression, scouting replacements, or exporting shareable comparison cards.",
      },
      {
        step: "04",
        title: "Smart Scout",
        href: "/scout",
        cta: "Open Smart Scout →",
        desc: "Discover tactical archetypes and younger replacements across all 5 seasons. Scoring formulas automatically adapt when defensive stats are available (24/25–26/27).",
      },
      {
        step: "05",
        title: "FPL Hub: My Team, Chip Advisor & Rival Spy",
        href: "/fpl",
        cta: "Open FPL Hub →",
        desc: "Connect your FPL Team ID for Live Gameweek points, Free Lineup Upgrades, Transfer Targets, Smart Chip Advisor (2026/27 rules), Rival Spy H2H, Optimal XI (£83m & Free Hit), Differentials, and the 5-GW Fixture Swing Matrix.",
      },
      {
        step: "06",
        title: "Club & Squad Intelligence",
        href: "/clubs",
        cta: "Open Clubs →",
        desc: "Analyze all 20 Premier League clubs across 5 seasons with finishing vs xG, squad leaders, positional depth, and minutes-weighted average age (24/25–26/27).",
      },
    ],
    metrics: [
      {
        term: "Per-90 (/90)",
        tag: "All Seasons",
        desc: "Scales raw totals to every 90 minutes played so rotation players and 38-match starters can be compared fairly.",
      },
      {
        term: "xG, xA & xGI",
        tag: "22/23 – 26/27",
        desc: "Expected Goals, Expected Assists, and Expected Goal Involvement (xG + xA) measuring underlying chance quality across all 5 seasons.",
      },
      {
        term: "Goals Prevented",
        tag: "Goalkeepers",
        desc: "xG Conceded minus actual Goals Conceded. Positive values mean the keeper saved more than an average shot-stopper.",
      },
      {
        term: "DefCon / 90",
        tag: "24/25 – 26/27",
        desc: "Official FPL Defensive Contributions per 90: Tackles + CBI for defenders; Tackles + CBI + Recoveries for midfielders and forwards.",
      },
      {
        term: "CBI / 90",
        tag: "24/25 – 26/27",
        desc: "Clearances, Blocks, and Interceptions per 90 — highlights positioning-first defenders who read danger early.",
      },
      {
        term: "FIP Projected xP",
        tag: "Live 26/27",
        desc: "Expected FPL points for the upcoming Gameweek blending underlying per-90 stats (45%), Form (35%), official FPL ep_next (20%), set-pieces, and Opponent L5 Form.",
      },
    ],
    methodology: [
      {
        title: "Why the 600-Minute Floor?",
        desc: "Percentiles, radars, and similarity scores require at least 600 minutes played (450 mins for Live FPL Planner). Without a minimum floor, a 20-minute cameo with one goal would distort rankings at 4.50 G/90.",
      },
      {
        title: "Positional Percentiles (0–100)",
        desc: "Every player is ranked strictly against peers in the same position and season. Defensive conceded stats (xGC/90 and GC/90) are inverted so the outer edge of a radar always means better.",
      },
      {
        title: "FDL Similarity Engine",
        desc: "Computes within-position Z-score RMS distance across normalized per-90 rates — incorporating Tackles, Recoveries, and CBI in 24/25, 25/26, and 26/27 — to surface genuine tactical matches.",
      },
      {
        title: "FIP Projected xP vs. Official FPL ep_next",
        desc: "Official FPL's raw ep_next largely mirrors recent 30-day Form without adjusting for opponent defense or venue. FIP Projected xP blends 45% role-aware underlying per-90 stats, 35% Form, and 20% official ep_next (+ set-piece bonuses), then adjusts for Home/Away, FDR, team momentum, and Opponent Last-5 goals conceded/scored (GA L5 / GF L5).",
      },
    ],
  },

  fa: {
    eyebrow: "راهنما و متدولوژی",
    heading: "FIP چطور کار می‌کنه؟",
    heroIntro: {
      beforeStrong1: "",
      strong1: "FIP (Football Intelligence Platform)",
      between1And2:
        " یک پلتفرم داده‌محور برای آنالیز لیگ برتر انگلیس و فانتزی (FPL) هست که با موتور ",
      strong2: "FDL (Football Data Lab)",
      between2And3:
        " کار می‌کنه. تمام صدک‌ها (Percentiles)، رادارها، شباهت بازیکن‌ها و پیش‌بینی امتیاز FPL به‌صورت کاملاً محاسباتی روی ",
      strong3: "۵ فصل کامل لیگ برتر (2022/23 تا فصل جاری 2026/27)",
      afterStrong3:
        " و با آپدیت خودکار روزانه و قبل از ددلاین‌ها محاسبه میشن — بدون هیچ عدد ساختگی یا امتیازدهی جعبه‌سیاه.",
    },
    ctaExplore: "شروع بررسی بازیکن‌ها ←",
    ctaFpl: "ورود به FPL Hub",
    ctaCompare: "مقایسه بازیکن‌ها",
    coreToolsTitle: "ابزارهای اصلی سایت",
    coreToolsSub:
      "جستجو ← پروفایل ← مقایسه ← اسکاوت هوشمند ← برنامه‌ریزی FPL ← آنالیز تیم‌ها",
    stepPrefix: "بخش",
    glossaryTitle: "فرهنگ اصطلاحات و متریک‌های کلیدی",
    glossarySub:
      "توضیح سریع و کاربردی آمارهایی که در کارت‌ها، رادارها، FPL Hub و مقایسه‌ها می‌بینید",
    methodologyTitle: "متدولوژی موتور FDL",
    methodologySub:
      "چطور FIP رتبه‌بندی‌ها، شباهت‌ها و پیش‌بینی‌های FPL را منصفانه، پست‌محور و شفاف نگه می‌دارد",
    workflows: [
      {
        step: "01",
        title: "Explore Players (جستجو و فیلتر بازیکن‌ها)",
        href: "/",
        cta: "باز کردن Explore ←",
        desc: "بیش از ۶۸۰ بازیکن فعال فصل 26/27 (و ۲٬۹۰۰+ رکورد در ۵ فصل) را بر اساس باشگاه، پست و آمارهای Per-90 فیلتر کنید؛ با قفل هوشمند پست برای مقایسه‌های دقیق.",
      },
      {
        step: "02",
        title: "Player Profiles & 5-Season Trajectory",
        href: "/",
        cta: "مشاهده پروفایل‌ها ←",
        desc: "در صفحه هر بازیکن، شاخص‌های تخصصی همان پست، رادار ۵محوره، بازیکن‌های مشابه (FDL Similar Players)، پنل FPL + ۵ بازی بعدی، کارت قابل اشتراک‌گذاری PNG و روند ۵ فصل اخیر (22/23 تا 26/27) را ببینید.",
      },
      {
        step: "03",
        title: "Cross-Season Compare (مقایسه بین‌فصلی)",
        href: "/compare",
        cta: "باز کردن Compare ←",
        desc: "هر دو بازیکن هم‌پست را در یک فصل یا بین دو فصل متفاوت (از 22/23 تا 26/27) روبه‌روی هم بگذارید — عالی برای سنجش پیشرفت بازیکن، پیدا کردن جانشین یا خروجی گرفتن کارت مقایسه.",
      },
      {
        step: "04",
        title: "Smart Scout (اسکاوت هوشمند)",
        href: "/scout",
        cta: "باز کردن Smart Scout ←",
        desc: "الگوهای تاکتیکی (Archetypes) و جانشین‌های جوان‌تر را در هر ۵ فصل پیدا کنید. فرمول امتیازدهی به‌طور خودکار در فصل‌هایی که آمار دفاعی کامل دارند (24/25 تا 26/27) دقیق‌تر می‌شود.",
      },
      {
        step: "05",
        title: "FPL Hub: تیم من، Chip Advisor و Rival Spy",
        href: "/fpl",
        cta: "باز کردن FPL Hub ←",
        desc: "با وارد کردن FPL Team ID، امتیاز زنده هفته (Live GW Points)، پیشنهاد تعویض رایگان ترکیب، بهترین ترنسفرها، مشاور هوشمند چیپ‌ها (با قوانین 2026/27)، مقایسه رودررو با رقیب (Rival Spy)، ترکیب ایده‌آل هفته (Optimal XI)، بازیکن‌های Differentials و ماتریس ۵ هفته بعدی (Fixture Swing) را یکجا ببینید.",
      },
      {
        step: "06",
        title: "Club & Squad Intelligence (آنالیز تیم‌ها)",
        href: "/clubs",
        cta: "باز کردن Clubs ←",
        desc: "هر ۲۰ تیم لیگ برتر را در ۵ فصل بررسی کنید: مقایسه گل‌زنی با xG، برترین‌های هر تیم، عمق ترکیب در هر پست و میانگین سنی وزنی بر اساس دقایق بازی (24/25 تا 26/27).",
      },
    ],
    metrics: [
      {
        term: "Per-90 (/90)",
        tag: "همه فصل‌ها",
        desc: "آمار خام بازیکن را به ازای هر ۹۰ دقیقه بازی نرمال می‌کند تا بازیکن‌های چرخشی و بازیکن‌های ثابت ۳۸ مسابقه‌ای عادلانه مقایسه شوند.",
      },
      {
        term: "xG, xA & xGI",
        tag: "22/23 – 26/27",
        desc: "گل مورد انتظار (xG)، پاس گل مورد انتظار (xA) و مجموع مشارکت هجومی مورد انتظار (xGI = xG + xA) برای سنجش کیفیت واقعی موقعیت‌ها.",
      },
      {
        term: "Goals Prevented",
        tag: "دروازه‌بان‌ها",
        desc: "اختلاف xG دریافتی با گل‌های خورده واقعی. عدد مثبت یعنی دروازه‌بان بیشتر از یک دروازه‌بان معمولی سیو داشته و تیم را نجات داده است.",
      },
      {
        term: "DefCon / 90",
        tag: "24/25 – 26/27",
        desc: "مشارکت دفاعی رسمی FPL در هر ۹۰ دقیقه: مجموع Tackles + CBI برای مدافع‌ها، و Tackles + CBI + Recoveries برای هافبک‌ها و مهاجم‌ها.",
      },
      {
        term: "CBI / 90",
        tag: "24/25 – 26/27",
        desc: "دفع توپ (Clearances)، بلاک شوت (Blocks) و قطع توپ (Interceptions) در هر ۹۰ دقیقه — مدافع‌هایی که جای‌گیری و بازی‌خوانی قوی دارند اینجا می‌درخشند.",
      },
      {
        term: "FIP Projected xP",
        tag: "زنده 26/27",
        desc: "امتیاز پیش‌بینی‌شده FPL برای هفته پیش‌رو؛ ترکیبی از آمارهای زیربنایی Per-90 (۴۵٪)، فرم اخیر (۳۵٪)، ep_next رسمی (۲۰٪)، ضربات ایستگاهی و فرم ۵ بازی اخیر حریف.",
      },
    ],
    methodology: [
      {
        title: "چرا حداقل ۶۰۰ دقیقه بازی لازم است؟",
        desc: "برای صدک‌ها، رادارها و امتیاز شباهت حداقل ۶۰۰ دقیقه بازی (و برای FPL Planner حداقل ۴۵۰ دقیقه) در نظر گرفته می‌شود؛ وگرنه یک بازیکن ذخیره که در ۲۰ دقیقه یک گل زده، با آمار مصنوعی 4.50 G/90 کل رتبه‌بندی را خراب می‌کند.",
      },
      {
        title: "صدک‌های هم‌پست (Positional Percentiles 0–100)",
        desc: "هر بازیکن فقط با بازیکن‌های هم‌پست خودش در همان فصل مقایسه می‌شود. آمارهای منفی مثل گل خورده و xGC برعکس محاسبه می‌شوند تا لبه بیرونی رادار همیشه به معنای عملکرد بهتر باشد.",
      },
      {
        title: "موتور شباهت بازیکن (FDL Similarity Engine)",
        desc: "با محاسبه فاصله Z-score روی نرخ‌های نرمال‌شده Per-90 در همان پست — شامل تکل، ریکاوری و CBI در فصل‌های 24/25 تا 26/27 — بازیکن‌هایی را پیدا می‌کند که واقعاً سبک بازی مشابهی دارند.",
      },
      {
        title: "فرق FIP Projected xP با ep_next رسمی FPL چیست؟",
        desc: "عدد ep_next رسمی FPL عمدتاً بازتاب فرم ۳۰ روز اخیر است و کیفیت دفاع حریف یا میزبان/مهمان بودن را دقیق لحاظ نمی‌کند. FIP Projected xP ترکیبی از ۴۵٪ آمارهای زیربنایی همان پست، ۳۵٪ فرم و ۲۰٪ ep_next (+ امتیاز ضربات ایستگاهی) می‌سازد و سپس بر اساس Home/Away، درجه سختی بازی (FDR)، مومنتوم تیم و گل زده/خورده ۵ بازی اخیر حریف (GA L5 / GF L5) تنظیمش می‌کند.",
      },
    ],
  },
};

export default function GuidePage() {
  const [lang, setLang] = useState<GuideLang>("en");
  const t = COPY[lang];
  const isFa = lang === "fa";

  return (
    <main
      dir={isFa ? "rtl" : "ltr"}
      className={`mx-auto max-w-6xl space-y-8 px-4 py-6 sm:py-8 ${
        isFa ? vazirmatn.className : ""
      }`}
    >
      {/* Hero */}
      <section className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-emerald-500/15 via-slate-900/80 to-slate-950 p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <FipLogo className="h-11 w-11 shrink-0" />
            <div>
              <p
                className={`text-xs font-semibold text-emerald-400 ${
                  isFa ? "" : "uppercase tracking-[0.18em]"
                }`}
              >
                {t.eyebrow}
              </p>
              <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {t.heading}
              </h1>
            </div>
          </div>

          {/* Language Toggle (Guide Only) */}
          <div
            dir="ltr"
            role="group"
            aria-label="Guide language"
            className="inline-flex items-center rounded-xl border border-white/10 bg-slate-950/75 p-1 text-xs font-semibold"
          >
            <button
              type="button"
              onClick={() => setLang("en")}
              aria-pressed={lang === "en"}
              className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                lang === "en"
                  ? "bg-emerald-500 font-bold text-slate-950 shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang("fa")}
              aria-pressed={lang === "fa"}
              className={`${vazirmatn.className} cursor-pointer rounded-lg px-3 py-1.5 transition ${
                lang === "fa"
                  ? "bg-emerald-500 font-bold text-slate-950 shadow-sm"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              فارسی
            </button>
          </div>
        </div>

        <p
          className={`mt-4 max-w-2xl text-sm text-slate-300 ${
            isFa ? "leading-7" : "leading-relaxed"
          }`}
        >
          {t.heroIntro.beforeStrong1}
          <strong className="text-white">{t.heroIntro.strong1}</strong>
          {t.heroIntro.between1And2}
          <strong className="text-emerald-300">{t.heroIntro.strong2}</strong>
          {t.heroIntro.between2And3}
          <strong className="text-white">{t.heroIntro.strong3}</strong>
          {t.heroIntro.afterStrong3}
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            {t.ctaExplore}
          </Link>
          <Link
            href="/fpl"
            className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:border-emerald-400/50 hover:bg-emerald-500/20"
          >
            {t.ctaFpl}
          </Link>
          <Link
            href="/compare"
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-white/[0.08]"
          >
            {t.ctaCompare}
          </Link>
        </div>
      </section>

      {/* 6 Core Workflows */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">{t.coreToolsTitle}</h2>
          <p className="text-xs text-slate-400">{t.coreToolsSub}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {t.workflows.map((w) => (
            <div
              key={w.step}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/60 p-5"
            >
              <div>
                <span
                  className={`text-[11px] font-bold text-emerald-400 ${
                    isFa ? "" : "tracking-widest"
                  }`}
                >
                  {t.stepPrefix} {w.step}
                </span>
                <h3 className="mt-1 text-base font-bold text-white">
                  {w.title}
                </h3>
                <p
                  className={`mt-2 text-xs text-slate-400 sm:text-sm ${
                    isFa ? "leading-6" : "leading-relaxed"
                  }`}
                >
                  {w.desc}
                </p>
              </div>
              <div className="mt-4">
                <Link
                  href={w.href}
                  className="text-xs font-semibold text-emerald-300 transition hover:text-emerald-200"
                >
                  {w.cta}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Metric Glossary */}
      <section className="rounded-3xl border border-white/[0.08] bg-slate-900/50 p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">{t.glossaryTitle}</h2>
          <p className="text-xs text-slate-400">{t.glossarySub}</p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {t.metrics.map((m) => (
            <div
              key={m.term}
              className="rounded-2xl border border-white/[0.06] bg-slate-950/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 dir="ltr" className="text-sm font-bold text-white">
                  {m.term}
                </h3>
                <span className="shrink-0 rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  {m.tag}
                </span>
              </div>
              <p
                className={`mt-2 text-xs text-slate-400 ${
                  isFa ? "leading-6" : "leading-relaxed"
                }`}
              >
                {m.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FDL Methodology */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">{t.methodologyTitle}</h2>
          <p className="text-xs text-slate-400">{t.methodologySub}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {t.methodology.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-5"
            >
              <h3 className="text-sm font-bold text-white">{item.title}</h3>
              <p
                className={`mt-2 text-xs text-slate-400 ${
                  isFa ? "leading-6" : "leading-relaxed"
                }`}
              >
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}