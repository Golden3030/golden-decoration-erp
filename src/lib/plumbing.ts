// حاسبة خامات السباكة (تغذية بولي 25 مم = 3/4 بوصة + صرف PVC) لحمام أو أكتر + مطبخ.
// المعادلات من وصف المستخدم، بالدمج المتفق عليه: معادلات كل حمام (بالمساحة ونوع النظام) + ثوابت المطبخ (مرة واحدة للشقة).
//
// لكل حمام (A = مساحة الحمام، L = الطول، P = المحيط):
//   مواسير بولي 25 مم (4 م): عادي 6.5 + (A - 4) × 0.4، دفن 9 + (A - 4) × 0.5  (الزيادة لما A أكبر من 4 م² بس)
//     والدفن بيتقسم 60% بولي عادي + 40% بولي فايبر (للمياه الساخنة)
//   تيهات لحام 25 مم: عادي 8، دفن 9
//   كيعان بسن نحاس (25 × 1/2"): عادي 9، دفن 6
//   كيعان بسن بأذن (25 × 1/2")، دفن بس: 2
//   جلبة/كوع بسن (25 × 3/4")، دفن بس: 3
//   محابس 3/4": 2 (بارد وساخن)
//   مواسير صرف 2 بوصة (3 م): ceil(P × 0.6 ÷ 3)
//   مواسير صرف 4 بوصة (3 م): ceil((L + 1.5) ÷ 3)
//   بيبة أرضية: 1
// المطبخ (مرة واحدة): مواسير بولي +3.5، تيهات +5، كيعان بسن 25×1/2" +5، محبس +1، بيبة +1.
// كيعان لحام 25 مم (90° و45°) = إجمالي مواسير التغذية × 4.
// التقريب لأعلى (للمشتريات) على إجمالي مواسير التغذية، وعلى مواسير الصرف لكل حمام (لأن الماسورة 3 م مش بتتشارك بين حمامين).

export type PlumbingSystem = "normal" | "buried";

export interface BathroomInput {
  name: string;
  lengthM: number;      // الطول (البعد الأكبر)
  widthM: number;
  areaM2?: number;      // لو الطول والعرض مش مكتوبين، بيتقدّر منها
  system: PlumbingSystem;
}

export interface BathroomResult {
  name: string;
  system: PlumbingSystem;
  areaM2: number;
  lengthM: number;
  perimeterM: number;
  estimated: boolean;       // الأبعاد مقدّرة من المساحة
  pipesExact: number;       // مواسير تغذية (قبل التقريب)
  tees: number;
  threadedElbows: number;
  earElbows: number;
  sleeves: number;
  valves: number;
  drain2: number;
  drain4: number;
  floorDrains: number;
}

export interface PlumbingResult {
  bathrooms: BathroomResult[];
  pipesTotal: number;       // مواسير تغذية 25 مم (4 م)
  pipesNormal: number;      // بولي عادي
  pipesFiber: number;       // بولي فايبر (للمياه الساخنة في الدفن)
  tees: number;
  weldedElbows: number;
  threadedElbows: number;   // 25 × 1/2"
  earElbows: number;
  sleeves: number;          // 25 × 3/4"
  valves: number;
  drain2: number;
  drain4: number;
  floorDrains: number;
  kitchen: boolean;
  assumptions: string[];
  warnings: string[];
}

const ceilN = (x: number) => Math.ceil(x - 1e-9);
const ASPECT = 1.3;

export function computePlumbing(bathrooms: BathroomInput[], kitchen: boolean): PlumbingResult {
  const warnings: string[] = [];
  const results: BathroomResult[] = [];

  for (const b of bathrooms) {
    let L = Math.max(b.lengthM, b.widthM);
    let W = Math.min(b.lengthM, b.widthM);
    let estimated = false;
    if (!(L > 0 && W > 0)) {
      if (b.areaM2 && b.areaM2 > 0) {
        // مفيش أبعاد: تقدير من المساحة بنسبة طول/عرض 1.3
        W = Math.sqrt(b.areaM2 / ASPECT);
        L = W * ASPECT;
        estimated = true;
        warnings.push(`${b.name}: الطول والمحيط مقدّرين من المساحة (نسبة ${ASPECT}). اكتب الطول والعرض لأرقام صرف أدق.`);
      } else {
        continue;
      }
    }
    const area = L * W;
    const extra = Math.max(0, area - 4);
    const buried = b.system === "buried";
    const perimeter = 2 * (L + W);
    results.push({
      name: b.name, system: b.system, areaM2: area, lengthM: L, perimeterM: perimeter, estimated,
      pipesExact: buried ? 9 + extra * 0.5 : 6.5 + extra * 0.4,
      tees: buried ? 9 : 8,
      threadedElbows: buried ? 6 : 9,
      earElbows: buried ? 2 : 0,
      sleeves: buried ? 3 : 0,
      valves: 2,
      drain2: ceilN((perimeter * 0.6) / 3),
      drain4: ceilN((L + 1.5) / 3),
      floorDrains: 1
    });
  }

  if (results.length === 0) warnings.push("أضف حمام واحد على الأقل بأبعاده (أو مساحته).");

  const sum = (f: (r: BathroomResult) => number) => results.reduce((s, r) => s + f(r), 0);
  const K = kitchen ? { pipes: 3.5, tees: 5, threaded: 5, valves: 1, drains: 1 } : { pipes: 0, tees: 0, threaded: 0, valves: 0, drains: 0 };

  const pipesTotal = ceilN(sum((r) => r.pipesExact) + K.pipes);
  const buriedExact = results.filter((r) => r.system === "buried").reduce((s, r) => s + r.pipesExact, 0);
  const pipesFiber = Math.min(pipesTotal, ceilN(buriedExact * 0.4));

  const assumptions = [
    "معادلات كل حمام بالمساحة ونوع النظام (عادي أو دفن) + ثوابت المطبخ مرة واحدة للشقة (مواسير 3.5، تيهات 5، كيعان بسن 5، محبس 1، بيبة 1).",
    "مواسير بولي 25 مم (3/4 بوصة) بطول 4 م. زيادة المساحة عن 4 م² بتزود المواسير (0.4 للعادي و0.5 للدفن لكل م²).",
    "التقريب لأعلى على إجمالي مواسير التغذية، وعلى مواسير الصرف لكل حمام.",
    "الدفن: 40% من مواسير الحمام بولي فايبر (للمياه الساخنة) والباقي بولي عادي.",
    "كيعان اللحام = إجمالي مواسير التغذية × 4.",
    "المحابس 2 لكل حمام (بارد وساخن) + 1 للمطبخ. مواسير الصرف 2 بوصة من محيط الحمام، و4 بوصة من طوله + 1.5 م.",
    "عدد القطع الصحية (حوض، قاعدة، دش، شطاف، سخان) مش داخل في المعادلات دي."
  ];

  return {
    bathrooms: results,
    pipesTotal,
    pipesNormal: pipesTotal - pipesFiber,
    pipesFiber,
    tees: sum((r) => r.tees) + K.tees,
    weldedElbows: pipesTotal * 4,
    threadedElbows: sum((r) => r.threadedElbows) + K.threaded,
    earElbows: sum((r) => r.earElbows),
    sleeves: sum((r) => r.sleeves),
    valves: sum((r) => r.valves) + K.valves,
    drain2: sum((r) => r.drain2),
    drain4: sum((r) => r.drain4),
    floorDrains: sum((r) => r.floorDrains) + K.drains,
    kitchen,
    assumptions,
    warnings
  };
}