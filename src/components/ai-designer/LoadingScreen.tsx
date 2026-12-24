// شاشة التحميل الموحدة (نفس شكل تحميل «اللوحات التنفيذية»).
import { Layers } from "lucide-react";

export default function LoadingScreen({ label = "جاري التحميل..." }: { label?: string }) {
  return (
    <div role="status" className="min-h-[50vh] flex items-center justify-center text-[#D4AF37]">
      <div className="flex flex-col items-center gap-3 animate-pulse">
        <Layers size={40} className="animate-spin" />
        <span className="text-sm font-bold">{label}</span>
      </div>
    </div>
  );
}
