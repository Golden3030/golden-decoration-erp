// اختبار حصر التصميم (المساحات). التشغيل: npx tsx scripts/test-design-takeoff.ts (القيم محسوبة بالإيد)
import { applySources } from "../src/lib/estimateSources";
import { designAreas, keepManual } from "../src/lib/designTakeoff";
import type { SpaceRow } from "../src/lib/spaceBrief";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const room = (name: string, room_type: string, length_m: number | null, width_m: number | null) =>
  ({ id: name, name, room_type, length_m, width_m, briefs: {}, renders: {}, site_photos: [] }) as unknown as SpaceRow;

// صالة 5×4 وحمام 2×3 بارتفاع 3: أرضية 20+6=26، دهان حوائط 18×3=54، دهان كلي 54+26=80،
// سيراميك حوائط 10×3=30، وزرة 18، السقف الافتراضي جبس بيت نور للاتنين: 26 م² ومحيط 28
const r = designAreas([room("صالة", "living", 5, 4), room("حمام", "bathroom", 2, 3), room("ناقص", "living", null, 3)], 3);
const a = r.areas;
eq("areas", [a.floor_area, a.wall_area, a.paint_area, a.wall_tile_area, a.baseboard_ml, a.ceiling_area, a.perimeter_ml], [26, 54, 80, 30, 18, 26, 28]);
eq("gypsum per meter: flat 26 m², trough 18+10", r.gypsum, { flat: 26, trough: 28 });
eq("cut tiles never less than net", [a.tile_floor_m2 >= 26, a.tile_wall_m2 >= 30], [true, true]);
eq("room without dims skipped with warning", [r.rooms, r.warnings.length], [2, 1]);
eq("no height → no walls", [designAreas([room("صالة", "living", 5, 4)], null).areas.wall_area], [0]);

const line = (name: string, unitPrice: number, manual?: boolean) => ({ category: "c", name, unit: "م", quantity: 2, unitPrice, laborCost: 0, description: "", manual });
eq("manual price survives recalculation, others refresh", keepManual([line("a", 10), line("b", 20)], [line("a", 99, true), line("b", 5)]).map((l) => l.unitPrice), [99, 20]);

const it = (id: string, unitPrice: number) => ({ id, category: "ceiling", quantity: 1, unitPrice, laborCost: 0 });
const list = [it("gen-ceiling-space-1", 100), it("gen-unitdesign-0", 70), it("manual-1", 5)];
eq("one source per category, manual always kept", [applySources(list).items.map((x) => x.id), applySources(list, { ceiling: "design" }).items.map((x) => x.id)], [["gen-ceiling-space-1", "manual-1"], ["gen-unitdesign-0", "manual-1"]]);
eq("totals shown per source", applySources(list).categories[0].totals, { tabs: 100, design: 70 });

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
