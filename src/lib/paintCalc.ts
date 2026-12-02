// حاسبة الدهانات والمعجون: سيلر مائي، معجون (2 أو 3 سكاكين)، بطانة، دهان نهائي (وجهين)، صنفرة، وأدوات.
// المعادلات من وصف المستخدم (شاملة هالك 10%، على أساس 3 سكاكين معجون + وجهين نهائي):
//   المساحة المدهونة = مساحة الشقة × 3.2 إلى 3.4 (حوالي 2.5 حوائط + 0.85 أسقف)، أو القياس الدقيق (حوائط + أسقف صافية)
//   سيلر مائي: بستلة 10 لتر تفرد 105 م²، جالون 3.5 لتر يفرد 40 م² (وجه واحد)
//   معجون (شكارة 15 كجم): 3 سكاكين = 22 م²، 2 سكينة = 32 م²
//   بطانة بلاستيك مط (بستلة 9 لتر): 80 م²
//   دهان نهائي (بستلة 9 لتر، وجهين): 50 م²
//   ورق صنفرة: فرخ لكل 10 م²
// الأدوات (رولات وفرش وتيب) معاملاتها مستنتجة من جدولك الاسترشادي (شقتين 100 و150 م²) وتتعدل.
// دوال بحتة.

export type PuttyCoats = 2 | 3;

export interface PaintInput {
  areaM2: number;
  puttyCoats: PuttyCoats;
  includeSealer: boolean;
  includePrimer: boolean;
  gallonForRemainder: boolean;  // الباقي في جالون بدل بستلة كاملة (زي جدولك)
  sealerBucketCov: number;      // 105
  sealerGallonCov: number;      // 40
  puttyCov3: number;            // 22
  puttyCov2: number;            // 32
  puttyBagKg: number;           // 15
  primerBucketCov: number;      // 80
  primerGallonCov: number;      // 31 (جالون 3.5 لتر مقابل بستلة 9 لتر، مستنتج)
  finalBucketCov: number;       // 50
  sandpaperM2: number;          // 10
  rollerM2: number;             // 125 (مستنتج من جدولك)
  brushM2: number;              // 165
  tapeM2: number;               // 82.5
}

export interface PackPlan { buckets: number; gallons: number }

export interface PaintResult {
  areaM2: number;
  sealer: PackPlan | null;
  puttyBags: number;
  puttyKg: number;
  primer: PackPlan | null;
  finalBuckets: number;
  sandpaperSheets: number;
  rollers: number;
  brushes: number;
  tapeRolls: number;
  assumptions: string[];
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);

// بستلات كاملة + جالون للباقي (لو الباقي أقل من تغطية الجالون)، أو بستلات بالتقريب لأعلى
function plan(area: number, bucketCov: number, gallonCov: number, useGallon: boolean): PackPlan {
  if (!(area > 0)) return { buckets: 0, gallons: 0 };
  if (!useGallon) return { buckets: ceilN(area / bucketCov), gallons: 0 };
  const full = Math.floor(area / bucketCov + 1e-9);
  const rem = area - full * bucketCov;
  if (rem <= 1e-9) return { buckets: full, gallons: 0 };
  return rem <= gallonCov + 1e-9 ? { buckets: full, gallons: 1 } : { buckets: full + 1, gallons: 0 };
}

export function computePaint(i: PaintInput): PaintResult {
  const warnings: string[] = [];
  const A = Math.max(0, i.areaM2);
  if (!(A > 0)) warnings.push("اكتب مساحة الدهانات (أو مساحة الشقة).");

  const puttyCov = i.puttyCoats === 3 ? i.puttyCov3 : i.puttyCov2;
  const puttyBags = A > 0 ? ceilN(A / puttyCov) : 0;

  const assumptions = [
    `المساحة المدهونة ${Math.round(A * 10) / 10} م² (حوائط + أسقف صافية).`,
    `معجون ${i.puttyCoats} سكاكين: شكارة (${i.puttyBagKg} كجم) تفرد ${puttyCov} م².`,
    i.includeSealer ? `سيلر مائي: بستلة (10 لتر) تفرد ${i.sealerBucketCov} م²${i.gallonForRemainder ? `، والباقي في جالون يفرد ${i.sealerGallonCov} م²` : ""}.` : "السيلر المائي غير محسوب.",
    i.includePrimer ? `بطانة بلاستيك مط: بستلة (9 لتر) تفرد ${i.primerBucketCov} م²${i.gallonForRemainder ? `، والباقي في جالون يفرد ${i.primerGallonCov} م² (مستنتج)` : ""}.` : "البطانة غير محسوبة.",
    `دهان نهائي: بستلة (9 لتر) تفرد ${i.finalBucketCov} م² على وجهين. صنفرة: فرخ لكل ${i.sandpaperM2} م².`,
    "المعدلات شاملة هالك 10%.",
    "أدوات الدهان (رولات وفرش وتيب) مستنتجة من جدولك: رول لكل 125 م²، فرشة لكل 165 م²، تيب لكل 82.5 م²."
  ];

  return {
    areaM2: A,
    sealer: i.includeSealer ? plan(A, i.sealerBucketCov, i.sealerGallonCov, i.gallonForRemainder) : null,
    puttyBags, puttyKg: puttyBags * i.puttyBagKg,
    primer: i.includePrimer ? plan(A, i.primerBucketCov, i.primerGallonCov, i.gallonForRemainder) : null,
    finalBuckets: A > 0 ? ceilN(A / i.finalBucketCov) : 0,
    sandpaperSheets: A > 0 ? ceilN(A / i.sandpaperM2) : 0,
    rollers: A > 0 ? ceilN(A / i.rollerM2) : 0,
    brushes: A > 0 ? ceilN(A / i.brushM2) : 0,
    tapeRolls: A > 0 ? ceilN(A / i.tapeM2) : 0,
    assumptions, warnings
  };
}

export const DEFAULT_PAINT: PaintInput = {
  areaM2: 0, puttyCoats: 3, includeSealer: true, includePrimer: true, gallonForRemainder: false,
  sealerBucketCov: 105, sealerGallonCov: 40, puttyCov3: 22, puttyCov2: 32, puttyBagKg: 15,
  primerBucketCov: 80, primerGallonCov: 31, finalBucketCov: 50, sandpaperM2: 10, rollerM2: 125, brushM2: 165, tapeM2: 82.5
};

export const PAINT_QUICK_FACTOR = 3.3; // من 3.2 إلى 3.4

// ---------- القياس الدقيق ----------
export interface PaintRoom {
  name: string;
  lengthM: number;
  widthM: number;
  heightM?: number;
  doors: number; doorWM: number; doorHM: number;
  windows: number; windowWM: number; windowHM: number;
  paintWalls: boolean;     // الحوائط بدهان (اقفلها للحمام والمطبخ المتكسيين)
  paintCeiling: boolean;
}

export interface PaintRoomResult { name: string; wallsM2: number; ceilingM2: number }

export function paintAreasFromRooms(rooms: PaintRoom[]): { wallsM2: number; ceilingsM2: number; rooms: PaintRoomResult[]; warnings: string[] } {
  const detail: PaintRoomResult[] = [];
  const warnings: string[] = [];
  for (const r of rooms) {
    if (!(r.lengthM > 0) || !(r.widthM > 0)) continue;
    const h = r.heightM && r.heightM > 0 ? r.heightM : 2.8;
    const gross = 2 * (r.lengthM + r.widthM) * h;
    const openings = r.doors * r.doorWM * r.doorHM + r.windows * r.windowWM * r.windowHM;
    if (r.paintWalls && openings > gross) warnings.push(`فتحات ${r.name} أكبر من مساحة حوائطها.`);
    detail.push({
      name: r.name,
      wallsM2: r.paintWalls ? Math.max(0, gross - openings) : 0,
      ceilingM2: r.paintCeiling ? r.lengthM * r.widthM : 0
    });
  }
  return {
    wallsM2: detail.reduce((s, r) => s + r.wallsM2, 0),
    ceilingsM2: detail.reduce((s, r) => s + r.ceilingM2, 0),
    rooms: detail, warnings
  };
}