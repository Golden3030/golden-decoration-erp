// اختبار الألوان المفضلة من الكتالوج. التشغيل: npx tsx scripts/test-favorite-paints.ts (القيم المتوقعة محسوبة بالإيد)
import { addFavoritePaint, normalizeFavoritePaints, removeFavoritePaint, unregisteredHexes, type FavoritePaint } from "../src/lib/favoritePaints";
import { emptyForm, formToPayload } from "../src/lib/designProjectsLogic";

let fails = 0;
const eq = (name: string, got: unknown, want: unknown) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) fails++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}: got ${JSON.stringify(got)} want ${JSON.stringify(want)}`);
};
const p = (id: string, hex: string): FavoritePaint => ({ paint_id: id, brand: "Jotun", color_code: id, color_name: "c" + id, hex });

const one = addFavoritePaint({ hexes: ["#111111"], paints: [] }, p("a", "#DFD5C7"));
eq("add keeps old hex and appends", [one.hexes, one.paints.length], [["#111111", "#DFD5C7"], 1]);
eq("old hex is unregistered", unregisteredHexes(one), ["#111111"]);
eq("same paint twice ignored", addFavoritePaint(one, p("a", "#DFD5C7")).paints.length, 1);
const two = addFavoritePaint(one, p("b", "#DFD5C7"));
eq("two paints may share a hex", [two.hexes.length, two.paints.length], [2, 2]);
eq("removing one keeps the shared hex", removeFavoritePaint(two, "a").hexes, ["#111111", "#DFD5C7"]);
eq("removing the last drops the hex", removeFavoritePaint(one, "a"), { hexes: ["#111111"], paints: [] });
const full = { hexes: Array.from({ length: 10 }, (_, i) => `#00000${i}`), paints: [] };
eq("11th color refused", addFavoritePaint(full, p("z", "#FFFFFF")).hexes.length, 10);
eq("bad stored values dropped", normalizeFavoritePaints([p("a", "#dfd5c7"), { paint_id: "x", hex: "red" }, null]).map((x) => x.hex), ["#DFD5C7"]);
eq("payload drops paints whose hex was removed", formToPayload({ ...emptyForm(), favoriteColors: "#DFD5C7", favoritePaints: [p("a", "#DFD5C7"), p("b", "#222222")] }).favorite_paints.map((x) => x.paint_id), ["a"]);

console.log(fails === 0 ? "\nALL PASS" : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);