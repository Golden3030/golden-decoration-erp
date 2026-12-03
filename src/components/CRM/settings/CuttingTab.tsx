"use client";

import { useState } from "react";
import SegmentedTabs from "@/components/ui/SegmentedTabs";
import CuttingSimulator from "@/components/CRM/settings/CuttingSimulator";
import GypsumCeilingCalculator from "@/components/CRM/settings/GypsumCeilingCalculator";
import InsulationCalculator from "@/components/CRM/settings/InsulationCalculator";
import MasonryCalculator from "@/components/CRM/settings/MasonryCalculator";
import ElectricalCalculator from "@/components/CRM/settings/ElectricalCalculator";
import SpotLightingCalculator from "@/components/CRM/settings/SpotLightingCalculator";
import PlumbingCalculator from "@/components/CRM/settings/PlumbingCalculator";
import PlasterCalculator from "@/components/CRM/settings/PlasterCalculator";
import MasisCalculator from "@/components/CRM/settings/MasisCalculator";
import AcCalculator from "@/components/CRM/settings/AcCalculator";
import PaintCalculator from "@/components/CRM/settings/PaintCalculator";

// تاب محاكي الخامات: صف بنود الحصر (كل بند له محاكيه)، وتحته الأقسام الفرعية للبند. البنود اللي لسه ما اتبنتش بتظهر "قريباً".
// أداة قص الأعواد والأطوال (LinearCuttingSimulator) متخبية دلوقتي، وترجع مع الكهرباء والسباكة.
type Module = "ceramic" | "gypsum" | "insulation" | "masonry" | "electrical" | "plumbing" | "plaster" | "masis" | "ac" | "paint";
type GypsumKind = "flat" | "light_pocket";
type ElectricalKind = "install" | "lighting";

export default function CuttingTab() {
  const [module, setModule] = useState<Module>("ceramic");
  const [gypsum, setGypsum] = useState<GypsumKind>("flat");
  const [electrical, setElectrical] = useState<ElectricalKind>("install");

  return (
    <div className="space-y-4" dir="rtl">
      <SegmentedTabs
        ariaLabel="بنود محاكي الخامات"
        value={module}
        onChange={setModule}
        options={[
          { key: "ceramic", label: "السيراميك" },
          { key: "gypsum", label: "الجبس بورد" },
          { key: "insulation", label: "العزل" },
          { key: "masonry", label: "المباني" },
          { key: "electrical", label: "الكهرباء" },
          { key: "plumbing", label: "السباكة" },
          { key: "plaster", label: "المحارة" },
          { key: "masis", label: "المصيص (الدهارة)" },
          { key: "ac", label: "التكييف" },
          { key: "paint", label: "الدهانات" }
        ]}
      />

      {module === "ceramic" && <CuttingSimulator />}

      {module === "insulation" && <InsulationCalculator />}

      {module === "masonry" && <MasonryCalculator />}

      {module === "electrical" && (
        <div className="space-y-4">
          <SegmentedTabs
            size="sm"
            ariaLabel="قسم الكهرباء"
            value={electrical}
            onChange={setElectrical}
            options={[
              { key: "install", label: "التأسيس" },
              { key: "lighting", label: "الإضاءة (سبوتات)" }
            ]}
          />
          {electrical === "install" && <ElectricalCalculator />}
          {electrical === "lighting" && <SpotLightingCalculator />}
        </div>
      )}

      {module === "plumbing" && <PlumbingCalculator />}

      {module === "plaster" && <PlasterCalculator />}

      {module === "masis" && <MasisCalculator />}

      {module === "ac" && <AcCalculator />}

      {module === "paint" && <PaintCalculator />}

      {module === "gypsum" && (
        <div className="space-y-4">
          <SegmentedTabs
            size="sm"
            ariaLabel="نوع السقف"
            value={gypsum}
            onChange={setGypsum}
            options={[
              { key: "flat", label: "سقف فلات" },
              { key: "light_pocket", label: "بيت نور" }
            ]}
          />
          {gypsum === "flat" && <GypsumCeilingCalculator key="flat" />}
          {gypsum === "light_pocket" && <GypsumCeilingCalculator key="pocket" pocket />}
        </div>
      )}
    </div>
  );
}