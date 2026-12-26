"use client";

import React, { useState } from "react";

export default function AdLinks({ ads }: { ads: { id: string; name: string; mkt_campaigns: { name: string } | null }[] }) {
  const [copied, setCopied] = useState("");
  if (!ads.length) return null;
  const link = (id: string) => `${window.location.origin}/calculator?ad=${id}`;
  return (
    <div className="md:col-span-2 border-t border-[#D4AF37]/20 pt-3">
      <p className="text-xs font-bold text-[#D4AF37]">روابط الإعلانات (حط رابط كل إعلان فيه)</p>
      {ads.map((a) => (
        <div key={a.id} className="flex items-center gap-3 border-b border-white/5 py-2 text-xs">
          <span className="flex-1 font-bold">{a.mkt_campaigns?.name} ← {a.name}</span>
          <button type="button" className="h-9 px-3 rounded-lg border border-[#D4AF37]/50 text-[#D4AF37] font-bold cursor-pointer"
            onClick={() => navigator.clipboard.writeText(link(a.id)).then(() => setCopied(a.id)).catch(() => window.prompt("انسخ الرابط", link(a.id)))}>
            {copied === a.id ? "✓ اتنسخ" : "نسخ الرابط"}
          </button>
        </div>
      ))}
    </div>
  );
}
