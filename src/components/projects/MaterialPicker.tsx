"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

const FIELD = "h-10 rounded-xl bg-[#020B1C] border border-[#243556] px-3 text-sm outline-none focus:border-[#D4AF37]";

// إضافة خامة للمشروع: من مكتبة الخامات، أو بالاسم لو مش موجودة فيها
export default function MaterialPicker({ projectId, onAdded }: { projectId: string; onAdded: () => void }) {
  const [products, setProducts] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [productId, setProductId] = useState("");
  const [unit, setUnit] = useState("");
  const [quantity, setQuantity] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("products_library").select("id, product_name, company, category, unit").order("product_name").then(({ data, error }) => {
      if (error) alert("تعذر تحميل مكتبة الخامات: " + error.message);
      setProducts(data || []);
    });
  }, []);

  const words = search.trim().toLowerCase();
  const matches = products.filter((p) => !words || `${p.product_name} ${p.company} ${p.category}`.toLowerCase().includes(words));
  const product = products.find((p) => String(p.id) === productId);

  const add = async () => {
    const name = product ? [product.product_name, product.company].filter(Boolean).join(" - ") : search.trim();
    const qty = Number(quantity);
    if (!name || !(qty > 0)) return alert("اختار الخامة (أو اكتب اسمها) وحدد كمية أكبر من صفر.");
    setSaving(true);
    const { error } = await supabase.from("project_materials").insert({
      project_id: projectId, product_id: product ? String(product.id) : null, name, unit: unit.trim() || product?.unit || "وحدة", quantity: qty,
    });
    setSaving(false);
    if (error) return alert("تعذر إضافة الخامة: " + error.message);
    setSearch("");
    setProductId("");
    setUnit("");
    setQuantity("");
    onAdded();
  };

  return (
    <div className="rounded-2xl border border-[#D4AF37]/30 bg-[#0A1730] p-4 mb-6 space-y-3">
      <h2 className="text-sm font-black text-[#D4AF37]">＋ إضافة خامة للمشروع</h2>
      <div className="grid md:grid-cols-2 gap-2">
        <input value={search} onChange={(e) => { setSearch(e.target.value); setProductId(""); }} placeholder="ابحث في مكتبة الخامات أو اكتب اسم جديد" className={FIELD} />
        <select value={productId} onChange={(e) => { setProductId(e.target.value); setUnit(products.find((p) => String(p.id) === e.target.value)?.unit || ""); }} className={FIELD}>
          <option value="">{matches.length ? `اختر من المكتبة (${matches.length})` : "غير موجودة: هتتضاف بالاسم المكتوب"}</option>
          {matches.map((p) => <option key={p.id} value={p.id}>{p.product_name} {p.company ? `- ${p.company}` : ""}</option>)}
        </select>
        <input type="number" min="0" step="any" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="الكمية المطلوبة" className={FIELD} />
        <input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="الوحدة (م²، شيكارة، لفة...)" className={FIELD} />
      </div>
      <button type="button" onClick={add} disabled={saving} className="h-10 px-5 rounded-xl bg-[#D4AF37] text-[#020B1C] text-sm font-black cursor-pointer disabled:opacity-50">
        {saving ? "جاري الإضافة..." : "إضافة"}
      </button>
    </div>
  );
}
