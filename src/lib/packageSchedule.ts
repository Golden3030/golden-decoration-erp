// جدول عميل الباقة: 8 مراحل بمدد ثابتة (أيام شغل)، والجمعة إجازة. التسليم التعاقدي خلال 120 يوم تقويمي.
export const PACKAGE_PHASES = [
  { key: "pkg_plumbing", name: "تأسيس السباكة", days: 10 },
  { key: "pkg_electric", name: "تأسيس الكهرباء", days: 10 },
  { key: "pkg_ceilings", name: "أعمال الأسقف", days: 10 },
  { key: "pkg_ceramic", name: "أعمال السيراميك", days: 15 },
  { key: "pkg_doors", name: "أعمال الأبواب والنوافذ", days: 5 },
  { key: "pkg_paint", name: "أعمال الدهانات", days: 30 },
  { key: "pkg_finishing", name: "تشطيب الكهرباء والسباكة", days: 5 },
  { key: "pkg_handover", name: "النظافة والتسليم النهائي", days: 5 },
];
export const CONTRACT_DAYS = 120;

const toDate = (iso: string) => new Date(`${iso}T00:00:00Z`);
const toIso = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (iso: string, n: number) => {
  const d = toDate(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return toIso(d);
};
const isFriday = (iso: string) => toDate(iso).getUTCDay() === 5;
const nextWorkDay = (iso: string) => (isFriday(iso) ? addDays(iso, 1) : iso);

/** أيام الشغل بين تاريخين (الاتنين محسوبين) */
export function workDays(start: string, end: string): number {
  let n = 0;
  for (let d = start; d <= end; d = addDays(d, 1)) if (!isFriday(d)) n++;
  return n;
}

export function buildPackagePhases(startDate: string) {
  let cursor = nextWorkDay(startDate);
  return PACKAGE_PHASES.map((phase, i) => {
    const start = cursor;
    let end = start;
    for (let done = 1; done < phase.days; done++) end = nextWorkDay(addDays(end, 1));
    cursor = nextWorkDay(addDays(end, 1));
    return { category_key: phase.key, phase_name: phase.name, sort_order: i + 1, status: "not_started", planned_start_date: start, planned_end_date: end };
  });
}

type PhaseRow = { phase_name: string; status: string; planned_start_date: string | null; planned_end_date: string | null };

/** نسبة الإنجاز = أيام المراحل المعتمدة ÷ كل الأيام. المرحلة الجارية = أول مرحلة لسه ما اتعتمدتش */
export function scheduleProgress(phases: PhaseRow[]) {
  const weight = (p: PhaseRow) => (p.planned_start_date && p.planned_end_date ? Math.max(1, workDays(p.planned_start_date, p.planned_end_date)) : 1);
  const total = phases.reduce((s, p) => s + weight(p), 0);
  const done = phases.filter((p) => p.status === "approved").reduce((s, p) => s + weight(p), 0);
  const current = phases.find((p) => p.status !== "approved");
  return { percent: total ? Math.round((done / total) * 100) : 0, stage: current?.phase_name || "تم التسليم" };
}

export type TrackPhase = PhaseRow & { actual_start_date?: string | null; actual_end_date?: string | null };

/** أيام الشغل المتأخرة بعد النهاية المخططة */
const lateDays = (plannedEnd: string, actual: string) => (actual > plannedEnd ? workDays(addDays(plannedEnd, 1), actual) : 0);

/** حالة البند: done / active / upcoming (لسه موعده ماجاش)، و late = أيام التأخير */
export function phaseState(p: TrackPhase, today: string) {
  const end = p.planned_end_date || today;
  if (p.status === "approved") return { state: "done" as const, late: lateDays(end, p.actual_end_date || end) };
  const started = p.status !== "not_started";
  const due = !!p.planned_start_date && today >= p.planned_start_date;
  return { state: started || due ? ("active" as const) : ("upcoming" as const), late: lateDays(end, today) };
}

export type Pause = { phase_id?: string; reason: string; party: string; start_date: string; end_date: string | null };
export const PARTIES: Record<string, string> = { company: "الشركة", client: "العميل", supplier: "المورد", external: "ظرف خارجي" };

/** أيام الشغل المتوقفة: من يوم التوقف لحد قبل يوم الاستئناف (أو لحد النهارده لو لسه متوقف) */
export function pauseDays(p: Pause, today: string): number {
  return workDays(p.start_date, p.end_date ? addDays(p.end_date, -1) : today);
}

const shiftDays = (date: string, n: number) => {
  let d = date;
  for (let i = 0; i < n; i++) d = nextWorkDay(addDays(d, 1));
  return d;
};

/**
 * المواعيد بعد التوقف: توقف العميل/المورد/الظرف الخارجي بيرحّل نهاية البند وكل اللي بعده.
 * توقف الشركة مابيرحّلش، فبيتحسب تأخير.
 */
export function applyPauses<T extends TrackPhase & { pauses?: Pause[] }>(phases: T[], today: string): T[] {
  let shift = 0;
  return phases.map((p) => {
    const own = (p.pauses || []).filter((x) => x.party !== "company").reduce((s, x) => s + pauseDays(x, today), 0);
    const before = shift;
    shift += own;
    return {
      ...p,
      planned_start_date: p.planned_start_date && shiftDays(p.planned_start_date, before),
      planned_end_date: p.planned_end_date && shiftDays(p.planned_end_date, shift),
    };
  });
}
