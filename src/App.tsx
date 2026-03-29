import { useEffect, useMemo, useRef, useState, useCallback } from "react";
import { getDeviceLocation, haptic, initNative, schedulePrayerTimesNotifications } from "./native";

type PrayerKey = "Fajr" | "Sunrise" | "Dhuhr" | "Asr" | "Maghrib" | "Isha";
type Timings = Record<PrayerKey, string> & { [k: string]: string };

interface AladhanDay {
  timings: Record<string, string>;
  date: {
    readable: string;
    timestamp: string;
    gregorian: { date: string; day: string; weekday: { en: string }; month: { number: number; en: string }; year: string };
    hijri: {
      date: string;
      day: string;
      weekday: { ar: string; en: string };
      month: { ar: string; en: string; number: number };
      year: string;
      designation: { abbreviated: string; expanded: string };
      holidays: string[];
    };
  };
  meta: { latitude: number; longitude: number; timezone: string; method: { id: number; name: string } };
}

interface AladhanResponseMonth {
  code: number;
  status: string;
  data: AladhanDay[];
}

type Madhab = "STANDARD" | "HANAFI";
type MethodType = "MWL" | "ISNA" | "Egypt" | "Makkah" | "Karachi" | "Algeria";

const WILAYAS = [
  { id: 1, ar: "أدرار", fr: "Adrar", lat: 27.874631, lon: -0.283055 },
  { id: 2, ar: "الشلف", fr: "Chlef", lat: 36.167631, lon: 1.331463 },
  { id: 3, ar: "الأغواط", fr: "Laghouat", lat: 33.800373, lon: 2.87746 },
  { id: 4, ar: "أم البواقي", fr: "Oum El Bouaghi", lat: 35.876254, lon: 7.113602 },
  { id: 5, ar: "باتنة", fr: "Batna", lat: 35.560428, lon: 6.153111 },
  { id: 6, ar: "بجاية", fr: "Béjaïa", lat: 36.75089, lon: 5.065612 },
  { id: 7, ar: "بسكرة", fr: "Biskra", lat: 34.850365, lon: 5.728315 },
  { id: 8, ar: "بشار", fr: "Béchar", lat: 31.617246, lon: -2.216095 },
  { id: 9, ar: "البليدة", fr: "Blida", lat: 36.420342, lon: 2.827925 },
  { id: 10, ar: "البويرة", fr: "Bouira", lat: 36.379611, lon: 3.901946 },
  { id: 11, ar: "تمنراست", fr: "Tamanrasset", lat: 22.785, lon: 5.522778 },
  { id: 12, ar: "تبسة", fr: "Tébessa", lat: 35.404219, lon: 8.124279 },
  { id: 13, ar: "تلمسان", fr: "Tlemcen", lat: 34.883606, lon: -1.315987 },
  { id: 14, ar: "تيارت", fr: "Tiaret", lat: 35.372931, lon: 1.316583 },
  { id: 15, ar: "تيزي وزو", fr: "Tizi Ouzou", lat: 36.7169, lon: 4.0497 },
  { id: 16, ar: "الجزائر", fr: "Alger", lat: 36.753769, lon: 3.058756 },
  { id: 17, ar: "الجلفة", fr: "Djelfa", lat: 34.675196, lon: 3.252971 },
  { id: 18, ar: "جيجل", fr: "Jijel", lat: 36.821092, lon: 5.766474 },
  { id: 19, ar: "سطيف", fr: "Sétif", lat: 36.189965, lon: 5.409973 },
  { id: 20, ar: "سعيدة", fr: "Saïda", lat: 34.836696, lon: 0.151182 },
  { id: 21, ar: "سكيكدة", fr: "Skikda", lat: 36.876251, lon: 6.909142 },
  { id: 22, ar: "سيدي بلعباس", fr: "Sidi Bel Abbès", lat: 35.200657, lon: -0.629881 },
  { id: 23, ar: "عنابة", fr: "Annaba", lat: 36.900671, lon: 7.763663 },
  { id: 24, ar: "قالمة", fr: "Guelma", lat: 36.466119, lon: 7.433778 },
  { id: 25, ar: "قسنطينة", fr: "Constantine", lat: 36.365, lon: 6.614722 },
  { id: 26, ar: "المدية", fr: "Médéa", lat: 36.263727, lon: 2.758912 },
  { id: 27, ar: "مستغانم", fr: "Mostaganem", lat: 35.932273, lon: 0.08974 },
  { id: 28, ar: "المسيلة", fr: "M'Sila", lat: 35.700756, lon: 4.543513 },
  { id: 29, ar: "معسكر", fr: "Mascara", lat: 35.397065, lon: 0.14078 },
  { id: 30, ar: "ورقلة", fr: "Ouargla", lat: 31.962697, lon: 5.328778 },
  { id: 31, ar: "وهران", fr: "Oran", lat: 35.698743, lon: -0.63488 },
  { id: 32, ar: "البيض", fr: "El Bayadh", lat: 33.682053, lon: 1.019722 },
  { id: 33, ar: "إليزي", fr: "Illizi", lat: 26.510542, lon: 8.472802 },
  { id: 34, ar: "برج بوعريريج", fr: "Bordj Bou Arreridj", lat: 36.073974, lon: 4.760474 },
  { id: 35, ar: "بومرداس", fr: "Boumerdès", lat: 36.76659, lon: 3.477351 },
  { id: 36, ar: "الطارف", fr: "El Tarf", lat: 36.767149, lon: 8.313944 },
  { id: 37, ar: "تندوف", fr: "Tindouf", lat: 27.672799, lon: -8.147808 },
  { id: 38, ar: "تيسمسيلت", fr: "Tissemsilt", lat: 35.607968, lon: 1.81089 },
  { id: 39, ar: "الوادي", fr: "El Oued", lat: 33.367338, lon: 6.863963 },
  { id: 40, ar: "خنشلة", fr: "Khenchela", lat: 35.432001, lon: 7.145509 },
  { id: 41, ar: "سوق أهراس", fr: "Souk Ahras", lat: 36.286999, lon: 7.952805 },
  { id: 42, ar: "تيبازة", fr: "Tipaza", lat: 36.588978, lon: 2.443732 },
  { id: 43, ar: "ميلة", fr: "Mila", lat: 36.450403, lon: 6.264314 },
  { id: 44, ar: "عين الدفلى", fr: "Aïn Defla", lat: 36.264347, lon: 1.967748 },
  { id: 45, ar: "النعامة", fr: "Naâma", lat: 33.266666, lon: -0.316667 },
  { id: 46, ar: "عين تموشنت", fr: "Aïn Témouchent", lat: 35.298616, lon: -1.139357 },
  { id: 47, ar: "غرداية", fr: "Ghardaïa", lat: 32.489, lon: 3.673 },
  { id: 48, ar: "غليزان", fr: "Relizane", lat: 35.73533, lon: 0.555721 },
] as const;

const PRAYER_ORDER: PrayerKey[] = ["Fajr", "Sunrise", "Dhuhr", "Asr", "Maghrib", "Isha"];
const PRAYER_AR: Record<PrayerKey, string> = {
  Fajr: "الفجر",
  Sunrise: "الشروق",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};
const PRAYER_FR: Record<PrayerKey, string> = {
  Fajr: "Fajr",
  Sunrise: "Chourouk",
  Dhuhr: "Dhuhr",
  Asr: "Asr",
  Maghrib: "Maghrib",
  Isha: "Isha",
};

const METHOD_MAP: Record<MethodType, { id: number; name: string; desc: string }> = {
  Algeria: { id: 20, name: "وزارة الشؤون الدينية - الجزائر", desc: "رسمي معتمد" },
  MWL: { id: 3, name: "رابطة العالم الإسلامي", desc: "معيار متزن" },
  ISNA: { id: 2, name: "الجمعية الإسلامية لأمريكا الشمالية", desc: "شائع بأمريكا" },
  Egypt: { id: 5, name: "الهيئة المصرية العامة للمساحة", desc: "مستخدم في شمال إفريقيا" },
  Makkah: { id: 4, name: "جامعة أم القرى - مكة", desc: "معدّل لمكة" },
  Karachi: { id: 1, name: "جامعة العلوم الإسلامية - كراتشي", desc: "شائع بباكستان" },
};

function stripTime(t: string) {
  // t like "05:24 (CET)" — keep HH:MM
  return (t || "").split(" ")[0];
}
function timeToMinutes(hhmm: string) {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
}
function formatHM(date: Date) {
  return date.toLocaleTimeString("ar-EG", { hour: "2-digit", minute: "2-digit", hour12: false });
}
function formatDayArabic(d: Date) {
  return d.toLocaleDateString("ar-DZ", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}
function formatDayFrench(d: Date) {
  return d.toLocaleDateString("fr-FR", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}
function addDays(d: Date, n: number) {
  const c = new Date(d); c.setDate(c.getDate() + n); return c;
}
function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function qiblaBearing(lat: number, lon: number) {
  // Kaaba
  const kaabaLat = 21.422487, kaabaLon = 39.826206;
  const φ1 = (lat * Math.PI) / 180;
  const φ2 = (kaabaLat * Math.PI) / 180;
  const Δλ = ((kaabaLon - lon) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  let brng = (Math.atan2(y, x) * 180) / Math.PI;
  brng = (brng + 360) % 360;
  return brng; // degrees from North clockwise
}

function useLocalStorage<T>(key: string, initial: T) {
  const [state, setState] = useState<T>(() => {
    if (typeof window === "undefined") return initial;
    const raw = localStorage.getItem(key);
    if (raw) { try { return JSON.parse(raw); } catch { } }
    return initial;
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(state));
    } catch {
      // ignore storage errors on restricted environments
    }
  }, [key, state]);
  return [state, setState] as const;
}

export default function App() {
  const [dark, setDark] = useLocalStorage<boolean>("muslim-dark", false);
  const [lang, setLang] = useLocalStorage<"ar" | "fr">("muslim-lang", "ar");
  const [method, setMethod] = useLocalStorage<MethodType>("muslim-method", "Algeria");
  const [school, setSchool] = useLocalStorage<Madhab>("muslim-madhab", "STANDARD");
  const [wilayaId, setWilayaId] = useLocalStorage<number>("muslim-wilaya", 16); // Alger by default
  const [customCoords, setCustomCoords] = useLocalStorage<{ lat: number; lon: number } | null>("muslim-custom-coords", null);
  const [showSettings, setShowSettings] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [nativeMessage, setNativeMessage] = useState<string | null>(null);

  const wilaya = useMemo(() => WILAYAS.find(w => w.id === wilayaId) || WILAYAS.find(w => w.id === 16)!, [wilayaId]);
  const activeCoords = customCoords ?? { lat: wilaya.lat, lon: wilaya.lon };

  // Today and month grid
  const today = useMemo(() => new Date(), []);
  const [cursorDate, setCursorDate] = useState<Date>(today); // selected day
  const month = cursorDate.getMonth() + 1;
  const year = cursorDate.getFullYear();

  const [monthData, setMonthData] = useState<AladhanDay[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // live clock
  const [now, setNow] = useState<Date>(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    void initNative();
  }, []);

  // fetch monthly times
  const fetchMonth = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const methodId = METHOD_MAP[method].id;
      const schoolParam = school === "HANAFI" ? 1 : 0;
      const url = `https://api.aladhan.com/v1/calendar?latitude=${activeCoords.lat}&longitude=${activeCoords.lon}&method=${methodId}&school=${schoolParam}&month=${month}&year=${year}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as AladhanResponseMonth;
      if (json.code !== 200) throw new Error("Aladhan error");
      setMonthData(json.data);
    } catch (e: any) {
      setError(e?.message || "خطأ في الشبكة");
    } finally {
      setLoading(false);
    }
  }, [activeCoords.lat, activeCoords.lon, method, school, month, year]);

  useEffect(() => { fetchMonth(); }, [fetchMonth]);

  const selectedDayData = useMemo(() => {
    if (!monthData) return null;
    const found = monthData.find(d => {
      const day = Number(d.date.gregorian.day);
      return day === cursorDate.getDate();
    });
    return found || null;
  }, [monthData, cursorDate]);

  const timings: Timings | null = useMemo(() => {
    if (!selectedDayData) return null;
    const t = { ...selectedDayData.timings } as Timings;
    // normalize
    for (const k of Object.keys(t)) t[k] = stripTime(t[k]);
    return t;
  }, [selectedDayData]);

  // next prayer computation
  const { nextPrayer, countdown, currentPrayer } = useMemo(() => {
    if (!timings) return { nextPrayer: null as PrayerKey | null, countdown: 0, currentPrayer: null as PrayerKey | null };
    const minsNow = now.getHours() * 60 + now.getMinutes();
    const seq: { key: PrayerKey; mins: number }[] = PRAYER_ORDER
      .filter(k => k !== "Sunrise") // don't count Sunrise as prayer
      .map(k => ({ key: k, mins: timeToMinutes(timings[k]) }))
      .sort((a, b) => a.mins - b.mins);

    let next: PrayerKey | null = null;
    let cur: PrayerKey | null = null;
    for (let i = 0; i < seq.length; i++) {
      const p = seq[i];
      const prev = seq[i - 1];
      if (minsNow < p.mins) {
        next = p.key;
        cur = prev?.key || seq[seq.length - 1].key; // before first is Isha of yesterday (visually)
        break;
      }
    }
    if (!next) { // after Isha -> next is Fajr (tomorrow)
      next = "Fajr";
      cur = "Isha";
    }
    // countdown in minutes to next
    const nextMins = timeToMinutes(timings[next]);
    let delta = nextMins - minsNow;
    if (delta < 0) delta += 24 * 60; // tomorrow Fajr
    return { nextPrayer: next, countdown: delta, currentPrayer: cur };
  }, [timings, now]);

  // Qibla
  const bearing = useMemo(() => qiblaBearing(activeCoords.lat, activeCoords.lon), [activeCoords.lat, activeCoords.lon]);

  // Hijri display
  const hijri = selectedDayData?.date.hijri;
  const greg = selectedDayData?.date.gregorian;

  // a11y focus trap for settings
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function onEsc(e: KeyboardEvent) { if (e.key === "Escape") { setShowSettings(false); setShowCalendar(false); } }
    window.addEventListener("keydown", onEsc); return () => window.removeEventListener("keydown", onEsc);
  }, []);

  useEffect(() => {
    function onResume() {
      fetchMonth();
    }
    window.addEventListener("appResume", onResume as EventListener);
    return () => window.removeEventListener("appResume", onResume as EventListener);
  }, [fetchMonth]);

  async function useGpsLocation() {
    setGpsLoading(true);
    setNativeMessage(null);
    try {
      const coords = await getDeviceLocation();
      if (!coords) {
        setNativeMessage(lang === "ar" ? "تعذر تحديد الموقع." : "Impossible de récupérer la position.");
        return;
      }
      await haptic("medium");
      setCustomCoords(coords);
      setNativeMessage(lang === "ar" ? "تم تفعيل الموقع الحالي." : "Position actuelle activée.");
    } finally {
      setGpsLoading(false);
    }
  }

  async function enablePrayerNotifications() {
    if (!timings) return;
    setNotifLoading(true);
    setNativeMessage(null);
    try {
      await schedulePrayerTimesNotifications({
        Fajr: timings.Fajr,
        Dhuhr: timings.Dhuhr,
        Asr: timings.Asr,
        Maghrib: timings.Maghrib,
        Isha: timings.Isha,
      });
      await haptic("light");
      setNativeMessage(lang === "ar" ? "تم جدولة تنبيهات الصلاة لهذا اليوم." : "Notifications de prière programmées pour aujourd’hui.");
    } finally {
      setNotifLoading(false);
    }
  }

  async function clearGpsLocation() {
    await haptic("light");
    setCustomCoords(null);
    setNativeMessage(lang === "ar" ? "تمت العودة إلى الولاية المختارة." : "Retour à la wilaya sélectionnée.");
  }

  // dynamic classes
  const rootCls = `min-h-screen w-full [direction:${lang === "ar" ? "rtl" : "ltr"}] ${dark ? "dark" : ""}`;
  const fontStack = lang === "ar"
    ? "font-[IBM_Plex_Sans_Arabic] tracking-[-0.01em]"
    : "font-[IBM_Plex_Sans]";

  return (
    <div className={rootCls} style={{ fontFamily: "'IBM Plex Sans Arabic', 'IBM Plex Sans', system-ui, -apple-system, Segoe UI, Roboto, Arial" }}>
      <div className="relative min-h-screen bg-[radial-gradient(1200px_800px_at_80%_-10%,rgba(16,185,129,0.12),transparent),radial-gradient(900px_700px_at_-10%_20%,rgba(59,130,246,0.10),transparent)] dark:bg-[radial-gradient(1200px_800px_at_80%_-10%,rgba(16,185,129,0.08),transparent),radial-gradient(900px_700px_at_-10%_20%,rgba(59,130,246,0.08),transparent)] text-slate-800 dark:text-slate-100">
        {/* Glow accents */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-emerald-400/20 blur-[100px]" />
          <div className="absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-sky-400/20 blur-[110px]" />
        </div>

        <header className="sticky top-0 z-30 backdrop-blur-xl bg-white/60 dark:bg-slate-900/60 border-b border-slate-200/60 dark:border-slate-800">
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-3">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 shadow-lg shadow-emerald-500/25 grid place-items-center">
                <span className="text-white font-[Amiri] text-[22px] leading-none">م</span>
              </div>
              <div className="leading-tight">
                <div className="text-[15px] font-semibold tracking-tight">Muslim</div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">{lang === "ar" ? "مواقيت الصلاة في الجزائر" : "Heures de prière en Algérie"}</div>
              </div>
            </div>

            <div className="ms-auto flex items-center gap-2">
              <button
                onClick={() => setLang(l => (l === "ar" ? "fr" : "ar"))}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 transition text-sm"
                aria-label="Toggle language"
              >
                {lang === "ar" ? "Français" : "العربية"}
              </button>
              <button
                onClick={() => setDark(d => !d)}
                className="h-9 w-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 transition grid place-items-center"
                aria-label="Toggle theme"
                title={dark ? (lang === "ar" ? "الوضع الفاتح" : "Mode clair") : (lang === "ar" ? "الوضع الداكن" : "Mode sombre")}
              >
                {dark ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 4v2M12 18v2M4 12H2M22 12h-2M5.64 5.64l-1.42-1.42M19.78 19.78l-1.42-1.42M18.36 5.64l1.42-1.42M4.22 19.78l1.42-1.42M12 7a5 5 0 1 0 0 10 5 5 0 0 0 0-10z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/></svg>
                )}
              </button>
              <button
                onClick={() => setShowCalendar(v => !v)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/70 dark:bg-slate-800/70 hover:bg-white dark:hover:bg-slate-800 transition text-sm"
              >
                {lang === "ar" ? "التقويم" : "Calendrier"}
              </button>
              <button
                onClick={() => setShowSettings(true)}
                className="h-9 px-3 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 hover:opacity-90 transition text-sm font-medium"
              >
                {lang === "ar" ? "الإعدادات" : "Paramètres"}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 md:py-8">
          {/* Top bar: city select & date */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 rounded-[28px] border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] p-4 md:p-5">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-2 rounded-2xl bg-slate-100/70 dark:bg-slate-800/70 px-3 h-11 border border-slate-200/70 dark:border-slate-700">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M12 2C8.1 2 5 5.1 5 9c0 5.2 7 13 7 13s7-7.8 7-13c0-3.9-3.1-7-7-7z" stroke="currentColor" strokeWidth="1.6"/><circle cx="12" cy="9" r="2.5" stroke="currentColor" strokeWidth="1.6"/></svg>
                    <select
                    className="bg-transparent outline-none text-[15px] min-w-[200px]"
                    value={String(wilayaId)}
                      onChange={e => { setWilayaId(Number(e.target.value)); setCustomCoords(null); void haptic("light"); }}
                    aria-label="Wilaya"
                  >
                    {WILAYAS.map(w => (
                      <option key={w.id} value={w.id}>{lang === "ar" ? `${w.id.toString().padStart(2, "0")} - ${w.ar}` : `${w.id.toString().padStart(2, "0")} - ${w.fr}`}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 ms-auto">
                  <button onClick={() => setCursorDate(addDays(cursorDate, -1))} className="h-11 w-11 grid place-items-center rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition" aria-label="Previous day">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M15 18l-6-6 6-6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                  <div className="px-4 h-11 rounded-2xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 grid place-items-center text-sm font-medium min-w-[230px] text-center">
                    <div className={`leading-5 ${fontStack}`}>
                      <div>{lang === "ar" ? formatDayArabic(cursorDate) : formatDayFrench(cursorDate)}</div>
                      <div className="text-[11px] opacity-70">
                        {greg ? `${greg.date} — ${hijri?.day} ${hijri?.month.ar} ${hijri?.year} هـ` : ""}
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={customCoords ? clearGpsLocation : useGpsLocation}
                    className="h-11 px-4 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-sm"
                  >
                    {gpsLoading
                      ? (lang === "ar" ? "...جارٍ تحديد الموقع" : "Position en cours")
                      : customCoords
                        ? (lang === "ar" ? "إيقاف الموقع" : "Arrêter GPS")
                        : (lang === "ar" ? "استعمال موقعي" : "Utiliser ma position")}
                  </button>
                  <button onClick={() => setCursorDate(addDays(cursorDate, 1))} className="h-11 w-11 grid place-items-center rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition" aria-label="Next day">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M9 6l6 6-6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>
                  </button>
                  <button onClick={() => setCursorDate(new Date())} className={`h-11 px-3 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-sm ${sameDay(cursorDate, new Date()) ? "opacity-50 pointer-events-none" : ""}`}>{lang === "ar" ? "اليوم" : "Aujourd’hui"}</button>
                </div>
              </div>

              {/* Next prayer hero */}
              <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2 relative overflow-hidden rounded-[26px] bg-gradient-to-br from-emerald-600 to-teal-600 text-white p-5 md:p-6 shadow-xl">
                  <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
                  <div className="absolute -left-24 -bottom-20 h-64 w-64 rounded-full bg-black/10 blur-2xl" />
                  <div className="flex items-start gap-4 relative">
                    <div className="h-12 w-12 rounded-2xl bg-white/15 grid place-items-center">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none"><path d="M12 2v4M12 18v4M2 12h4M18 12h4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83" stroke="white" strokeWidth="1.6" strokeLinecap="round"/></svg>
                    </div>
                    <div className="flex-1">
                      <div className="text-sm opacity-90">{lang === "ar" ? "الصلاة القادمة" : "Prochaine prière"}</div>
                      <div className="mt-1 flex items-baseline gap-3">
                        <div className="text-3xl md:text-4xl font-bold tracking-tight">
                          {nextPrayer ? (lang === "ar" ? PRAYER_AR[nextPrayer] : PRAYER_FR[nextPrayer]) : "—"}
                        </div>
                        {timings && nextPrayer && (
                          <div className="text-lg md:text-xl font-semibold bg-white/15 px-3 py-1 rounded-xl">
                            {timings[nextPrayer]}
                          </div>
                        )}
                      </div>
                      <div className="mt-3 flex items-center gap-3 text-sm">
                        <div className="px-3 py-1.5 rounded-xl bg-white/15 font-mono tracking-wider">{Math.floor(countdown / 60).toString().padStart(2, "0")}:{String(countdown % 60).padStart(2, "0")}:{(59 - now.getSeconds()).toString().padStart(2, "0")}</div>
                        <span className="opacity-85">{lang === "ar" ? "متبقٍّ" : "restants"}</span>
                        <span className="opacity-50">•</span>
                        <span className="opacity-85">{lang === "ar" ? "الآن" : "Maintenant"} {formatHM(now)}</span>
                      </div>
                    </div>

                    {/* small Qibla */}
                    <div className="hidden md:block w-28 h-28 rounded-2xl bg-white/10 p-3">
                      <div className="relative w-full h-full rounded-full border border-white/30">
                        <div className="absolute inset-0 grid place-items-center">
                          <div className="text-[10px] opacity-90">Qibla</div>
                        </div>
                        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[2px] h-[46%] bg-white origin-bottom rounded-full" style={{ transform: `translate(-50%, -100%) rotate(${bearing}deg)` }} />
                        <div className="absolute top-1 left-1/2 -translate-x-1/2 text-[10px]">N</div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                    {PRAYER_ORDER.filter(k => k !== "Sunrise").map(k => {
                      const active = currentPrayer === k;
                      const isNext = nextPrayer === k;
                      return (
                        <div key={k} className={`rounded-2xl p-3 border ${active ? "bg-white text-slate-900 border-white" : "bg-white/10 border-white/20"} ${isNext ? "ring-2 ring-white/70" : ""}`}>
                          <div className="text-[11px] opacity-80">{lang === "ar" ? PRAYER_AR[k] : PRAYER_FR[k]}</div>
                          <div className="text-xl font-semibold mt-1 font-mono">{timings ? timings[k] : "--:--"}</div>
                          <div className="text-[10px] mt-1 opacity-70">{active ? (lang === "ar" ? "الآن" : "En cours") : isNext ? (lang === "ar" ? "القادمة" : "Prochaine") : ""}</div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Qibla card */}
                <div className="rounded-[26px] border border-slate-200/70 dark:border-slate-800 bg-white/80 dark:bg-slate-900/60 backdrop-blur-xl p-5 shadow-lg flex flex-col">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="h-9 w-9 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 grid place-items-center">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 2l3 7h7l-5.5 4 2 7L12 16l-6.5 4 2-7L2 9h7l3-7z" stroke="currentColor" strokeWidth="1.4"/></svg>
                    </div>
                    <div className="font-semibold">{lang === "ar" ? "اتجاه القبلة" : "Direction de la Qibla"}</div>
                  </div>
                  <div className="flex-1 grid place-items-center">
                    <div className="relative w-44 h-44 rounded-full border-[10px] border-slate-200 dark:border-slate-800 bg-[conic-gradient(from_0deg_at_50%_50%,rgba(0,0,0,0.04),transparent_30%,rgba(0,0,0,0.04)_60%,transparent)] dark:bg-[conic-gradient(from_0deg_at_50%_50%,rgba(255,255,255,0.06),transparent_30%,rgba(255,255,255,0.06)_60%,transparent)]">
                      <div className="absolute inset-3 rounded-full border border-slate-300/60 dark:border-slate-700" />
                      <div className="absolute inset-0 grid place-items-center">
                        <div className="text-xs text-slate-500 dark:text-slate-400">N</div>
                      </div>
                      <div className="absolute left-1/2 top-1/2" style={{ transform: `translate(-50%, -100%) rotate(${bearing}deg)` }}>
                        <div className="w-[3px] h-[70px] bg-emerald-600 rounded-full origin-bottom shadow-[0_0_12px_rgba(16,185,129,0.6)]" />
                        <div className="w-3 h-3 rounded-full bg-emerald-600 -mt-1.5 -ms-[5px] shadow-md" />
                      </div>
                      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 text-[11px] opacity-70">
                        {Math.round(bearing)}°
                      </div>
                    </div>
                  </div>
                  <div className="mt-4 text-[13px] text-slate-600 dark:text-slate-300 leading-6">
                    {lang === "ar"
                      ? <>الإحداثيات: {wilaya.lat.toFixed(3)}°, {wilaya.lon.toFixed(3)}° — الزاوية من الشمال باتجاه عقارب الساعة.</>
                      : <>Coordonnées: {wilaya.lat.toFixed(3)}°, {wilaya.lon.toFixed(3)}° — angle depuis le nord, sens horaire.</>}
                  </div>
                </div>
              </div>
            </div>

            {/* Day details */}
            <div className="rounded-[28px] border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] p-4 md:p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="h-9 w-9 rounded-xl bg-emerald-600 text-white grid place-items-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M8 7V3M16 7V3M3 11h18M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
                </div>
                <div className="font-semibold">{lang === "ar" ? "تفاصيل اليوم" : "Détails du jour"}</div>
              </div>

              {loading && (
                <div className="animate-pulse space-y-3">
                  <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded" />
                  <div className="h-5 bg-slate-200 dark:bg-slate-800 rounded w-5/6" />
                  <div className="h-32 bg-slate-200 dark:bg-slate-800 rounded-2xl" />
                </div>
              )}
              {error && (
                <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-3 text-sm dark:bg-red-950/40 dark:border-red-900 dark:text-red-200">
                  {lang === "ar" ? "تعذر جلب البيانات. تحقق من الاتصال." : "Impossible de récupérer les données. Vérifiez la connexion."}
                  <div className="text-[11px] opacity-70 mt-1">{error}</div>
                </div>
              )}

              {!loading && !error && timings && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3">
                    {PRAYER_ORDER.map(k => (
                      <div key={k} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/50 p-3 flex items-center justify-between">
                        <div>
                          <div className="text-[12px] opacity-70">{lang === "ar" ? PRAYER_AR[k] : PRAYER_FR[k]}</div>
                          <div className="text-xl font-semibold font-mono">{timings[k]}</div>
                        </div>
                        <div className={`h-9 w-9 rounded-xl grid place-items-center ${k === "Sunrise" ? "bg-amber-500/15 text-amber-600" : "bg-emerald-500/15 text-emerald-600"}`}>
                          {/* icons */}
                          {k === "Fajr" && <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 12h4l2-4 4 8 2-4h6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>}
                          {k === "Sunrise" && <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41M12 7a5 5 0 0 0 0 10 5 5 0 0 0 0-10z" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>}
                          {k === "Dhuhr" && <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="5" stroke="currentColor" strokeWidth="1.6"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg>}
                          {k === "Asr" && <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M3 13c2-3 5-4 9-4 2 0 4 .5 6 1.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>}
                          {k === "Maghrib" && <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M4 16c2-2 5-3 8-3 2 0 4 .4 6 1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/><path d="M3 19h18" stroke="currentColor" strokeWidth="1.4"/></svg>}
                          {k === "Isha" && <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" stroke="currentColor" strokeWidth="1.6"/></svg>}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3 bg-white/60 dark:bg-slate-900/40">
                    <div className="text-[12px] opacity-70 mb-1">{lang === "ar" ? "التاريخ الهجري" : "Date hégirienne"}</div>
                    <div className="font-[Amiri] text-xl">
                      {hijri?.day} {hijri?.month.ar} {hijri?.year} هـ
                    </div>
                    <div className="text-[12px] opacity-70 mt-1">
                      {lang === "ar" ? "الموافق" : "Correspondant à"} {greg?.date}
                    </div>
                    {hijri?.holidays && hijri.holidays.length > 0 && (
                      <div className="mt-2 inline-flex items-center gap-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-200 px-3 py-1 text-[12px]">
                        <span>✨</span><span>{hijri.holidays.join(" ، ")}</span>
                      </div>
                    )}
                  </div>

                  <button onClick={() => fetchMonth()} className="w-full h-11 rounded-2xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 transition text-sm font-medium">
                    {lang === "ar" ? "تحديث" : "Rafraîchir"}
                  </button>

                  <button
                    onClick={enablePrayerNotifications}
                    className="w-full h-11 rounded-2xl bg-emerald-600 text-white hover:bg-emerald-500 transition text-sm font-medium disabled:opacity-60"
                    disabled={notifLoading}
                  >
                    {notifLoading
                      ? (lang === "ar" ? "...جارٍ التجهيز" : "Préparation...")
                      : (lang === "ar" ? "تفعيل تنبيهات الصلاة" : "Activer les alertes")}
                  </button>

                  {nativeMessage && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:border-emerald-900 dark:text-emerald-200 p-3 text-sm">
                      {nativeMessage}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Monthly calendar strip */}
          <div className="mt-6 rounded-[28px] border border-slate-200/70 dark:border-slate-800 bg-white/70 dark:bg-slate-900/60 backdrop-blur-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.15)] p-4 md:p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="h-9 w-9 rounded-xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 grid place-items-center">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M8 7V3M16 7V3M3 11h18M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
                </div>
                <div className="font-semibold">{lang === "ar" ? "تقويم الشهر" : "Calendrier mensuel"}</div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={() => setCursorDate(new Date(year, month - 2, 1))} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm">
                  {lang === "ar" ? "الشهر السابق" : "Mois précédent"}
                </button>
                <div className="font-medium text-sm px-3">{new Date(year, month - 1, 1).toLocaleDateString(lang === "ar" ? "ar-DZ" : "fr-FR", { month: "long", year: "numeric" })}</div>
                <button onClick={() => setCursorDate(new Date(year, month, 1))} className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm">
                  {lang === "ar" ? "الشهر التالي" : "Mois suivant"}
                </button>
              </div>
            </div>

            <div className="overflow-x-auto -mx-2 px-2">
              <div className="grid" style={{ gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: "10px", minWidth: 700 }}>
                {(lang === "ar"
                  ? ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
                  : ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"]).map(d => (
                  <div key={d} className="text-[11px] opacity-60 text-center pb-1">{d}</div>
                ))}
                {/* leading blanks */}
                {(() => {
                  const first = new Date(year, month - 1, 1);
                  const startIdx = first.getDay(); // 0 Sun
                  return Array.from({ length: startIdx }).map((_, i) => <div key={`b${i}`} />);
                })()}
                {/* days */}
                {(() => {
                  const daysInMonth = new Date(year, month, 0).getDate();
                  const cells: React.ReactNode[] = [];
                  for (let d = 1; d <= daysInMonth; d++) {
                    const dateObj = new Date(year, month - 1, d);
                    const isToday = sameDay(dateObj, new Date());
                    const isSelected = sameDay(dateObj, cursorDate);
                    const dayTimings = monthData?.find(x => Number(x.date.gregorian.day) === d)?.timings;
                    const fajr = dayTimings ? stripTime(dayTimings.Fajr) : "--:--";
                    const maghrib = dayTimings ? stripTime(dayTimings.Maghrib) : "--:--";
                    cells.push(
                      <button
                        key={d}
                        onClick={() => setCursorDate(dateObj)}
                        className={`text-right rounded-2xl border p-3 transition text-[12px] bg-white/70 dark:bg-slate-900/50 hover:bg-white dark:hover:bg-slate-800 ${isSelected ? "border-emerald-500 ring-2 ring-emerald-500/30" : "border-slate-200 dark:border-slate-800"} ${isToday ? "shadow-[inset_0_0_0_2px_rgba(16,185,129,0.35)]" : ""}`}
                      >
                        <div className="flex items-center justify-between">
                          <div className={`h-7 w-7 rounded-xl grid place-items-center font-semibold ${isSelected ? "bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800"}`}>{d}</div>
                          <div className="text-[10px] opacity-70">{dateObj.toLocaleDateString(lang === "ar" ? "ar-DZ" : "fr-FR", { weekday: "short" })}</div>
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2">
                            <div className="text-[10px] opacity-60">{lang === "ar" ? "الفجر" : "Fajr"}</div>
                            <div className="font-mono text-[13px] font-semibold">{fajr}</div>
                          </div>
                          <div className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2">
                            <div className="text-[10px] opacity-60">{lang === "ar" ? "المغرب" : "Maghrib"}</div>
                            <div className="font-mono text-[13px] font-semibold">{maghrib}</div>
                          </div>
                        </div>
                      </button>
                    );
                  }
                  return cells;
                })()}
              </div>
            </div>
          </div>

          {/* Info footer */}
          <div className="mt-8 text-center text-[12px] text-slate-500 dark:text-slate-400">
            {lang === "ar"
             }
          </div>
        </main>

        {/* Settings modal */}
        {showSettings && (
          <div className="fixed inset-0 z-40">
            <div className="absolute inset-0 bg-black/50" onClick={() => setShowSettings(false)} />
            <div
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              className="absolute inset-x-0 bottom-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[720px] rounded-t-[28px] md:rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5 md:p-6"
            >
              <div className="flex items-center gap-3 mb-4">
                <div className="h-10 w-10 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 grid place-items-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z" stroke="currentColor" strokeWidth="1.6"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V22a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 8 20.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 3.6 16a1.65 1.65 0 0 0-1.51-1H2a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 3.6 8a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 8 3.6a1.65 1.65 0 0 0 1-1.51V2a2 2 0 1 1 4 0v.09A1.65 1.65 0 0 0 16 3.6a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 20.4 8c.36.43.9.68 1.51.68H22a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" stroke="currentColor" strokeWidth="1.2"/></svg>
                </div>
                <div className="text-lg font-semibold">{lang === "ar" ? "الإعدادات" : "Paramètres"}</div>
                <button className="ms-auto h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800" onClick={() => setShowSettings(false)}>{lang === "ar" ? "إغلاق" : "Fermer"}</button>
              </div>

              <div className="mb-4 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 bg-slate-50/80 dark:bg-slate-800/30">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-semibold">{lang === "ar" ? "الوضع الحالي" : "Position active"}</div>
                    <div className="text-[12px] opacity-70 mt-1">
                      {customCoords
                        ? (lang === "ar" ? "يتم الحساب من GPS" : "Calcul depuis le GPS")
                        : (lang === "ar" ? `الولاية المختارة: ${wilaya.ar}` : `Wilaya sélectionnée: ${wilaya.fr}`)}
                    </div>
                  </div>
                  <div className="text-[12px] font-mono px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700">
                    {activeCoords.lat.toFixed(3)}, {activeCoords.lon.toFixed(3)}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-sm font-semibold mb-2">{lang === "ar" ? "طريقة الحساب" : "Méthode de calcul"}</div>
                  <div className="grid gap-2">
                    {(Object.keys(METHOD_MAP) as MethodType[]).map(k => {
                      const m = METHOD_MAP[k];
                      const selected = method === k;
                      return (
                        <button
                          key={k}
                          onClick={() => setMethod(k)}
                          className={`text-start rounded-xl p-3 border transition ${selected ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"}`}
                        >
                          <div className="font-medium">{m.name}</div>
                          <div className="text-[12px] opacity-70">{m.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4">
                  <div className="text-sm font-semibold mb-2">{lang === "ar" ? "المذهب (العصر)" : "École (Asr)"}</div>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { key: "STANDARD", ar: "شافعي/مالكي/حنبلي", fr: "Standard" },
                      { key: "HANAFI", ar: "حنفي", fr: "Hanafi" },
                    ].map(o => {
                      const selected = school === o.key;
                      return (
                        <button
                          key={o.key}
                          onClick={() => setSchool(o.key as Madhab)}
                          className={`rounded-xl p-3 border text-start transition ${selected ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800"}`}
                        >
                          <div className="font-medium">{lang === "ar" ? o.ar : o.fr}</div>
                          <div className="text-[12px] opacity-70">{o.key === "STANDARD" ? (lang === "ar" ? "ظلّ واحد" : "Ombre simple") : (lang === "ar" ? "ظلّان" : "Ombre double")}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-4 text-sm font-semibold mb-2">{lang === "ar" ? "المظهر" : "Thème"}</div>
                  <div className="flex items-center gap-2">
                    <button onClick={() => { setDark(false); void haptic("light"); }} className={`h-10 px-3 rounded-xl border ${!dark ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 dark:border-slate-800"}`}>{lang === "ar" ? "فاتح" : "Clair"}</button>
                    <button onClick={() => { setDark(true); void haptic("light"); }} className={`h-10 px-3 rounded-xl border ${dark ? "border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30" : "border-slate-200 dark:border-slate-800"}`}>{lang === "ar" ? "داكن" : "Sombre"}</button>
                    <button onClick={() => { setLang(l => l === "ar" ? "fr" : "ar"); void haptic("light"); }} className="h-10 px-3 rounded-xl border border-slate-200 dark:border-slate-800">{lang === "ar" ? "Français" : "العربية"}</button>
                  </div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-2">
                <button onClick={() => setShowSettings(false)} className="h-11 px-5 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium">{lang === "ar" ? "تم" : "Terminer"}</button>
              </div>
            </div>
          </div>
        )}

        {/* Calendar sheet (optional expanded view) */}
        {showCalendar && (
          <div className="fixed inset-0 z-40">
            <div className="absolute inset-0 bg-black/50" onClick={() => setShowCalendar(false)} />
            <div className="absolute inset-x-0 bottom-0 md:inset-auto md:top-1/2 md:left-1/2 md:-translate-x-1/2 md:-translate-y-1/2 w-full md:w-[880px] max-h-[85vh] overflow-auto rounded-t-[28px] md:rounded-[28px] border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl p-5">
              <div className="flex items-center gap-3 mb-3">
                <div className="h-10 w-10 rounded-2xl bg-slate-900 text-white dark:bg-white dark:text-slate-900 grid place-items-center">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none"><path d="M8 7V3M16 7V3M3 11h18M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/></svg>
                </div>
                <div className="text-lg font-semibold">{lang === "ar" ? "التقويم الشهري" : "Calendrier mensuel"}</div>
                <button className="ms-auto h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800" onClick={() => setShowCalendar(false)}>{lang === "ar" ? "إغلاق" : "Fermer"}</button>
              </div>

              <div className="grid gap-3">
                {/* Reuse month grid but larger */}
                <div className="grid" style={{ gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: "10px" }}>
                  {(lang === "ar"
                    ? ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"]
                    : ["Dim", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam"]).map(d => (
                    <div key={d} className="text-[11px] opacity-60 text-center pb-1">{d}</div>
                  ))}
                  {(() => {
                    const first = new Date(year, month - 1, 1);
                    const startIdx = first.getDay();
                    return Array.from({ length: startIdx }).map((_, i) => <div key={`b${i}`} />);
                  })()}
                  {(() => {
                    const daysInMonth = new Date(year, month, 0).getDate();
                    const rows: React.ReactNode[] = [];
                    for (let d = 1; d <= daysInMonth; d++) {
                      const dateObj = new Date(year, month - 1, d);
                      const isToday = sameDay(dateObj, new Date());
                      const isSelected = sameDay(dateObj, cursorDate);
                      const dayTimings = monthData?.find(x => Number(x.date.gregorian.day) === d)?.timings;
                      const times = dayTimings ? PRAYER_ORDER.filter(k => k !== "Sunrise").map(k => ({ k, t: stripTime(dayTimings[k]) })) : [];
                      rows.push(
                        <div key={d} className={`rounded-2xl border p-3 bg-white/70 dark:bg-slate-900/50 ${isSelected ? "border-emerald-500 ring-2 ring-emerald-500/30" : "border-slate-200 dark:border-slate-800"} ${isToday ? "shadow-[inset_0_0_0_2px_rgba(16,185,129,0.35)]" : ""}`}>
                          <div className="flex items-center justify-between mb-2">
                            <div className={`h-8 w-8 rounded-xl grid place-items-center font-semibold ${isSelected ? "bg-emerald-600 text-white" : "bg-slate-100 dark:bg-slate-800"}`}>{d}</div>
                            <div className="text-[11px] opacity-70">{dateObj.toLocaleDateString(lang === "ar" ? "ar-DZ" : "fr-FR", { weekday: "short" })}</div>
                          </div>
                          <div className="grid grid-cols-2 gap-2 text-[11px]">
                            {times.map(({ k, t }) => (
                              <div key={k} className="rounded-xl bg-slate-50 dark:bg-slate-800/70 p-2 flex items-center justify-between">
                                <span className="opacity-70">{lang === "ar" ? PRAYER_AR[k] : PRAYER_FR[k]}</span>
                                <span className="font-mono font-semibold">{t}</span>
                              </div>
                            ))}
                          </div>
                          <button onClick={() => { setCursorDate(dateObj); setShowCalendar(false); }} className="mt-3 w-full h-9 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-[12px]">{lang === "ar" ? "عرض اليوم" : "Voir le jour"}</button>
                        </div>
                      );
                    }
                    return rows;
                  })()}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* background decorative arabesque */}
        <svg className="pointer-events-none fixed -z-10 opacity-[0.06] dark:opacity-[0.09] top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" width="900" height="900" viewBox="0 0 600 600" aria-hidden>
          <defs>
            <pattern id="arab" width="60" height="60" patternUnits="userSpaceOnUse">
              <path d="M30 0l6 10 10 6-10 6-6 10-6-10-10-6 10-6z" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="600" height="600" fill="url(#arab)" />
        </svg>
      </div>

      <style>{`
        :root { color-scheme: ${dark ? "dark" : "light"}; }
        html { scroll-behavior: smooth; }
        body { background: ${dark ? "#0b1220" : "#f8fafc"}; }
        * { -webkit-tap-highlight-color: transparent; }
      `}</style>
    </div>
  );
}