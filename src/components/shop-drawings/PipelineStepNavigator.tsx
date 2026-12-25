"use client";

import React from "react";
import { CheckCircle2, Clock, CircleDot, AlertCircle } from "lucide-react";
import { SHOP_DRAWINGS_PROMPTS, SHOP_DRAWING_STEPS_ORDER } from "@/data/shopDrawingsPrompts";
import type { ShopDrawingStepState } from "@/lib/shopDrawingsTypes";

interface Props {
  currentStepCode: string;
  stepsState: Record<string, ShopDrawingStepState>;
  onSelectStep: (code: string) => void;
}

export default function PipelineStepNavigator({
  currentStepCode,
  stepsState,
  onSelectStep
}: Props) {
  return (
    <div className="w-full bg-[#07132a] border border-[#D4AF37]/40 rounded-2xl p-3 md:p-4 shadow-xl">
      <div className="flex items-center justify-between gap-2 mb-3 px-1">
        <span className="text-xs font-black text-[#D4AF37] flex items-center gap-1.5">
          <CircleDot size={15} /> تسلسل إنتاج اللوحات التنفيذية (10 مراحل متتالية)
        </span>
        <span className="text-[10px] text-gray-400 font-mono">
          SHOP DRAWINGS PIPELINE
        </span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2">
        {SHOP_DRAWING_STEPS_ORDER.map((code, index) => {
          const def = SHOP_DRAWINGS_PROMPTS[code];
          const state = stepsState[code];
          const isCurrent = code === currentStepCode;
          const isApproved = state?.status === "approved";
          const isGenerated = state?.status === "generated";

          return (
            <button
              key={code}
              type="button"
              onClick={() => onSelectStep(code)}
              className={`p-2.5 rounded-xl border text-right transition-all flex flex-col justify-between gap-1.5 cursor-pointer relative overflow-hidden ${
                isCurrent
                  ? "bg-gradient-to-b from-[#0c1e3d] to-[#040e20] border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.3)] scale-[1.02]"
                  : isApproved
                  ? "bg-[#020B1C] border-emerald-500/50 hover:border-emerald-400 text-gray-200"
                  : isGenerated
                  ? "bg-[#020B1C] border-amber-500/50 hover:border-amber-400 text-gray-200"
                  : "bg-[#020B1C] border-[#243556] hover:border-[#D4AF37]/50 text-gray-400"
              }`}
            >
              <div className="flex items-center justify-between w-full">
                <span className={`text-[10px] font-mono font-black ${isCurrent ? "text-[#D4AF37]" : "text-gray-400"}`}>
                  {String(index + 1).padStart(2, "0")}
                </span>
                {isApproved ? (
                  <CheckCircle2 size={13} className="text-emerald-400" />
                ) : isGenerated ? (
                  <Clock size={13} className="text-amber-400" />
                ) : (
                  <span className="w-2 h-2 rounded-full bg-gray-600" />
                )}
              </div>

              <div>
                <span className="text-[9px] font-mono font-bold block text-[#D4AF37]">
                  {code}
                </span>
                <span className={`text-[11px] font-bold block truncate ${isCurrent ? "text-white" : "text-gray-300"}`}>
                  {def?.titleAr || code}
                </span>
              </div>

              {isCurrent && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#D4AF37] shadow-[0_0_8px_#D4AF37]" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
