// نفس تصميم GoldButton (كحلي بحدود وإضاءة ذهبية) بمقاس يناسب لوحات الأدوات
const base =
  "rounded-xl border-2 px-2.5 py-2 text-xs font-medium text-[#D4AF37] select-none transition-all duration-300 active:scale-95 disabled:opacity-40 cursor-pointer";

export const button = `${base} bg-[#020B1C] border-[#243556] hover:border-[#D4AF37]/60`;
export const active = `${base} bg-gradient-to-b from-[#0c1e3d] to-[#040e20] border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.35)]`;
export const field =
  "w-full bg-[#020B1C] border border-[#243556] focus:border-[#D4AF37] rounded-lg p-2 text-xs text-[#D4AF37] placeholder:text-gray-500 outline-none";
export const title = "text-[11px] font-bold text-[#D4AF37] border-b border-[#243556] pb-1";
