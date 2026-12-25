// حصر تشطيبات التصميم من مقاسات واختيارات كل فراغ. نفس محرك الحصر والأسعار (computeBom) بدون أي تغيير في قواعده:
// المساحات غير التشطيبية كلها صفر. القاعدة المعتمدة: بدون خصم فتحات وبدون هالك (غير قص البلاط الفعلي).
import {
  computeBom, gypsumAreasFor, tileRatiosFor, bomToEstimateLines,
  type BomItem, type BomMaterial, type BomRoomFactor, type EstimateLineShape, type LaborConfig, type SimInput,
} from "./bomEngine";
import type { SpaceRow } from "./spaceBrief";
import { isWet, readUnitDesign, spaceType } from "./unitDesign";

const r2 = (n: number) => Math.round(n * 100) / 100;

export function designAreas(spaces: SpaceRow[], height: number | null) {
  const warnings: string[] = [];
  const rooms: { name: string; widthM: number; lengthM: number; wet: boolean; ceiling: string }[] = [];
  for (const s of spaces) {
    if (!s.length_m || !s.width_m) { warnings.push(`${s.name}: المقاسات ناقصة، مش داخل الحصر.`); continue; }
    const ceiling = readUnitDesign(s).brief.ceiling.type;
    rooms.push({ name: s.name, widthM: s.width_m, lengthM: s.length_m, wet: isWet(spaceType(s)), ceiling });
  }
  if (!height) warnings.push("ارتفاع السقف مش مكتوب في بيانات المشروع، فالحوائط مش محسوبة.");
  const h = height ?? 0;
  const perimeter = (x: { widthM: number; lengthM: number }) => 2 * (x.widthM + x.lengthM);
  const sum = (list: typeof rooms, f: (x: (typeof rooms)[number]) => number) => list.reduce((t, x) => t + f(x), 0);
  const dry = rooms.filter((x) => !x.wet), wet = rooms.filter((x) => x.wet);
  const floor = sum(rooms, (x) => x.widthM * x.lengthM);
  const walls = sum(dry, (x) => perimeter(x) * h);
  const wallTile = sum(wet, (x) => perimeter(x) * h);
  const ratio = tileRatiosFor(rooms, wet, h);
  const gypsum = rooms.filter((x) => x.ceiling === "flat_only" || x.ceiling === "flat_led_trough");
  const areas = {
    floor_area: r2(floor), wall_area: r2(walls), ceiling_area: r2(sum(gypsum, (x) => x.widthM * x.lengthM)),
    paint_area: r2(walls + floor), wall_tile_area: r2(wallTile),
    tile_floor_m2: r2(floor * ratio.floor), tile_wall_m2: r2(wallTile * ratio.wall),
    perimeter_ml: r2(sum(gypsum, perimeter)), baseboard_ml: r2(sum(dry, perimeter)),
    ...gypsumAreasFor(gypsum.map((x) => ({ widthM: x.widthM, lengthM: x.lengthM, pocket: x.ceiling === "flat_led_trough" }))),
  };
  // الجبس في المقايسة بالمتر توريد وتركيب: الفلات بمساحة السقف، وبيت النور بالمتر الطولي (محيط الغرفة)
  const troughMl = r2(sum(rooms.filter((x) => x.ceiling === "flat_led_trough" || x.ceiling === "trough_only"), perimeter));
  return { areas, warnings, rooms: rooms.length, gypsum: { flat: areas.ceiling_area, trough: troughMl } };
}

export function designTakeoff(
  items: BomItem[], materials: BomMaterial[], factors: BomRoomFactor[], labor: LaborConfig,
  spaces: SpaceRow[], height: number | null, board = "كناوف"
): { lines: EstimateLineShape[]; warnings: string[] } {
  const { areas, warnings, rooms, gypsum } = designAreas(spaces, height);
  if (rooms === 0) return { lines: [], warnings };
  const zero: Record<string, number> = {};
  for (const m of materials) if (m.basis !== "per_unit") zero[m.basis] = 0;
  for (const i of items) if (i.labor_basis && i.labor_basis !== "per_unit") zero[i.labor_basis] = 0;
  const total = areas.floor_area;
  const inp: SimInput = {
    totalArea: total, bedrooms: 0, bathrooms: 0, kitchens: 0, receptions: 0,
    overrides: { ...zero, ...areas, plaster_area: 0, apartment_area: 0, ceiling_area: 0, perimeter_ml: 0,
      gyp_boards: 0, gyp_studs: 0, gyp_angle: 0, gyp_stud_screws: 0, gyp_board_screws: 0, gyp_fibershot: 0 } as SimInput["overrides"],
  };
  // البنود اللي مالهاش أساس مساحة (بالعدد) مش من تشطيبات التصميم
  const bom = computeBom(items, materials.filter((m) => m.basis !== "per_unit" && m.basis !== "apartment_area"), factors, inp, labor);
  const lines = bomToEstimateLines(bom.groups).filter((l) => l.quantity > 0)
    .map((l) => ({ ...l, description: `تصميم الوحدة: ${l.description}` }));
  const gyp = (name: string, unit: string, quantity: number) => {
    if (quantity > 0) lines.push({ category: "ceiling", name, unit, quantity, unitPrice: 0, laborCost: 0,
      description: `تصميم الوحدة: توريد وتركيب ألواح ${board}، صاج 0.4 مم شامل الزوايا والأوميجا وقطاعات C.` });
  };
  gyp("جبس بورد فلات (توريد وتركيب)", "م²", gypsum?.flat ?? 0);
  gyp("بيت نور (توريد وتركيب)", "م.ط", gypsum?.trough ?? 0);
  return { lines, warnings };
}

export type PricedLine = EstimateLineShape & { manual?: boolean };

// السعر المكتوب بالإيد بيفضل بعد «إعادة الحساب»: سعر الوحدة للخامة، والمبلغ للمصنعية
export function keepManual(fresh: PricedLine[], old: PricedLine[]): PricedLine[] {
  const key = (l: PricedLine) => `${l.category}|${l.name}|${l.unit}`;
  const manual = new Map(old.filter((l) => l.manual).map((l) => [key(l), l]));
  return fresh.map((l) => {
    const m = manual.get(key(l));
    return m ? { ...l, unitPrice: m.unitPrice, laborCost: m.laborCost, manual: true } : l;
  });
}
