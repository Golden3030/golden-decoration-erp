"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabaseClient";
import {
  FileText,
  Sparkles,
  CheckCircle2,
  Clock,
  Layers,
  Building2,
  Upload,
  RefreshCw,
  Printer,
  ChevronRight,
  Send,
  Plus,
  ArrowRight,
  AlertTriangle,
  ImagePlus,
  Trash2,
  Sofa
} from "lucide-react";
import GoldButton from "@/components/ui/GoldButton";
import PipelineStepNavigator from "@/components/shop-drawings/PipelineStepNavigator";
import type { DrawTool } from "@/components/shop-drawings/CadViewer";
import { packImages, unpackImages, uploadToDrive } from "@/lib/driveClient";
import Sidebar from "@/components/layout/Sidebar";
import { MOLDING_STEPS, moldingDrawing, moldingScale, moldingTables } from "@/lib/sheetMolding";
import ShopDrawingA3Frame from "@/components/shop-drawings/ShopDrawingA3Frame";
import {
  SHOP_DRAWINGS_PROMPTS,
  SHOP_DRAWING_STEPS_ORDER,
  compileShopDrawingPrompt
} from "@/data/shopDrawingsPrompts";
import { KIND_LABELS, toSizedDataUrl, type CadElement } from "@/lib/cadTypes";
import { ARC_KINDS, findConflicts, type ArcItem } from "@/lib/arcItems";
import ArcPanel from "@/components/shop-drawings/ArcPanel";
import FurniturePanel from "@/components/shop-drawings/FurniturePanel";
import { FURNITURE_PRESETS, boxAt, centerOf, footprint, rotateElement } from "@/lib/furniture";
import { EQUIPMENT, equipmentTables, furnitureTables, nextRef, type SheetTable } from "@/lib/sheetData";
import AnnotationPanel from "@/components/shop-drawings/AnnotationPanel";
import MepPanel, { type MepForm } from "@/components/shop-drawings/MepPanel";
import { MEP, SHEET_NUMBERS, mepTables, nextTag } from "@/lib/sheetMep";
import { buildWalls, elevationPages, wallTables, type Wall } from "@/lib/sheetWall";
import { DECOR_TYPES } from "@/lib/sheetDecorTypes";
import DecorPanel from "@/components/shop-drawings/DecorPanel";
import { DEFAULT_MEP_NOTES, cutList, withDims, decorDrawing, decorImages, decorScales, decorTables, dimensionNotes, partCode, readParts } from "@/lib/sheetDecor";
import PlumbingPanel, { type PlumbForm } from "@/components/shop-drawings/PlumbingPanel";
import { DEFAULT_MATERIALS, PLUMB, plumbingTables } from "@/lib/sheetPlumbing";
import ElectricalPanel, { type ElecForm } from "@/components/shop-drawings/ElectricalPanel";
import { DEFAULT_CIRCUITS, ELEC, electricalTables } from "@/lib/sheetElectrical";
import EquipmentPanel, { type EquipmentForm } from "@/components/shop-drawings/EquipmentPanel";
import type { ShopDrawingsState, ShopDrawingStepState } from "@/lib/shopDrawingsTypes";

// إحداثيات الرسم مرتبطة بصورة المسقط، فتغييرها يلغي نتائج كل اللوحات
function resetResults(steps: Record<string, ShopDrawingStepState>, keepDecor = true) {
  return Object.fromEntries(
    Object.entries(steps).map(([code, step]) => [
      code,
      keepDecor && code === "GD-ELV-01" ? step : { ...step, status: "not_started" as const, elements: [], warnings: [], tables: [], notes: "", resultImage: null, generatedAt: null, approvedAt: null }
    ])
  );
}

export default function ShopDrawingsHubPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [projectsList, setProjectsList] = useState<any[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  const [state, setState] = useState<ShopDrawingsState>({
    project: {
      projectName: "مشروع سكني فاخر",
      clientName: "اسم العميل",
      unitCode: "GD-UNIT-01",
      unitArea: "150",
      unitComponents: "ريسبشن، 3 غرف نوم، مطبخ، 2 حمام، تراس",
      unitLocation: "القاهرة الجديدة",
      titleBlockProject: "مشروع سكني فاخر",
      titleBlockBlock: "",
      titleBlockModel: "",
      titleBlockOwner: "اسم العميل",
      floorPlanImage: null,
      referenceLayoutImage: null,
      furnitureReferenceImage: null,
      analyzedAreaTotal: null,
      analyzedSummary: "",
      createdAt: new Date().toISOString()
    },
    currentStepIndex: 0,
    furnitureApproval: {
      status: "idle",
      suggestedText: "",
      rooms: [],
      approvedAt: null
    },
    equipment: {
      tvs: [],
      acs: [],
      heaters: [],
      ceilingNotes: ""
    },
    steps: {}
  });

  const [analyzingPlan, setAnalyzingPlan] = useState(false);
  const [generatingDrawing, setGeneratingDrawing] = useState(false);
  const [customPromptInput, setCustomPromptInput] = useState("");
  const [notesByStep, setNotesByStep] = useState<Record<string, string>>({});
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [tool, setTool] = useState<string | null>(null); // معرف البند الجاري رسمه أو "scale"
  const [items, setItems] = useState<ArcItem[]>([]);
  const [wallHeight, setWallHeight] = useState("");
  const [planSize, setPlanSize] = useState<{ w: number; h: number } | null>(null);
  const [metersPerWidth, setMetersPerWidth] = useState<number | null>(null); // لا يتأثر بتصغير الصورة
  const metersPerPx = metersPerWidth && planSize ? metersPerWidth / planSize.w : null;
  const [thickness, setThickness] = useState(10);
  const [preset, setPreset] = useState(0);
  const [noteForm, setNoteForm] = useState({ name: "", size: "", rotation: 0 });
  const [customName, setCustomName] = useState("");
  const [circuits, setCircuits] = useState(DEFAULT_CIRCUITS);
  const [materials, setMaterials] = useState(DEFAULT_MATERIALS);
  const [mepForm, setMepForm] = useState<MepForm>({ kind: "", room: "", name: "", data: {} });
  const [mepData, setMepData] = useState<Record<string, string>>({});
  const [numbers, setNumbers] = useState<Record<string, string>>({});
  const [unitId, setUnitId] = useState<string | null>(null);
  const [decorRoom, setDecorRoom] = useState("");
  const [plumb, setPlumb] = useState<PlumbForm>({ kind: "pl_wc", install: "أرضي عادي", room: "", wd: '1/2"', height: "25", dd: '4" (110mm)', slope: "2%", to: "عمود الصرف", size: "", name: "" });
  const [elec, setElec] = useState<ElecForm>({ kind: "el_spot", circuit: "C1", height: "", box: "بدون", length: "", name: "" });
  const [equipment, setEquipment] = useState<EquipmentForm>({
    key: "ac", name: "", room: "", spec: EQUIPMENT.ac.spec, height: "2.80",
    w: String(EQUIPMENT.ac.w), d: String(EQUIPMENT.ac.d), length: ""
  });
  const [dims, setDims] = useState({ w: "2.2", d: "0.9" });
  const [rotation, setRotation] = useState(0);
  const [saving, setSaving] = useState(false);
  const [loadingSaved, setLoadingSaved] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  // الحفظ التلقائي: لا يعمل إلا بعد استرجاع ناجح حتى لا يكتب فراغاً فوق المحفوظ
  const [ready, setReady] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [conflict, setConflict] = useState(false);
  const [versions, setVersions] = useState<{ id: string; label: string; created_at: string }[] | null>(null);
  const [pendingVersion, setPendingVersion] = useState("");
  const baseline = useRef<string | null>(null);
  const failed = useRef("");
  const baseUpdatedAt = useRef<string | null>(null);
  const [areaMismatchNote, setAreaMismatchNote] = useState("");
  const lastPlan = useRef<string | null | undefined>(null);
  const loadingProject = useRef("");

  useEffect(() => {
    const initialSteps: Record<string, ShopDrawingStepState> = {};
    SHOP_DRAWING_STEPS_ORDER.forEach((code) => {
      const def = SHOP_DRAWINGS_PROMPTS[code];
      initialSteps[code] = {
        code,
        titleAr: def?.titleAr || code,
        titleEn: def?.titleEn || "",
        category: def?.category || "architectural",
        status: "not_started",
        userPrompt: def?.defaultPrompt || "",
        notes: "",
        resultImage: null,
        generatedAt: null,
        approvedAt: null,
        revision: 1
      };
    });

    setState((prev) => ({
      ...prev,
      steps: initialSteps
    }));
  }, []);

  useEffect(() => {
    async function fetchProjects() {
      try {
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
          router.push("/");
          return;
        }

        const { data, error } = await supabase
          .from("projects")
          .select("id, project_name, client_name, unit_type, area, location, plan_url")
          .order("created_at", { ascending: false });

        if (error) throw error;

        if (data && data.length > 0) {
          setProjectsList(data);
          setSelectedProjectId(data[0].id);
          applyProjectData(data[0]);
        }
      } catch (err) {
        console.error("Error fetching projects for shop drawings:", err);
      } finally {
        setLoading(false);
      }
    }

    fetchProjects();
  }, [router]);

  const applyProjectData = (p: any) => {
    const projectName = p.project_name || "مشروع بدون اسم";
    const clientName = p.client_name || p.customers?.name || "العميل الرئيسي";
    setAreaMismatchNote("");
    setNotesByStep({});
    setItems([]);
    setMetersPerWidth(null);
    setWallHeight("");
    setThickness(10);
    setCircuits(DEFAULT_CIRCUITS);
    setMaterials(DEFAULT_MATERIALS);
    setMepData({});
    setNumbers({});
    setTool(null);
    loadSaved(p.id);
    setState((prev) => ({
      ...prev,
      steps: resetResults(prev.steps, false),
      project: {
        ...prev.project,
        projectName,
        clientName,
        unitCode: `GD-P-${p.id.slice(0, 6).toUpperCase()}`,
        unitArea: String(p.area || "120"),
        unitComponents: p.unit_type || prev.project.unitComponents || "",
        unitLocation: p.location || "القاهرة",
        titleBlockProject: projectName,
        titleBlockBlock: prev.project.titleBlockBlock || "",
        titleBlockModel: p.unit_type || prev.project.titleBlockModel || "",
        titleBlockOwner: clientName,
        floorPlanImage: p.plan_url || null,
        analyzedAreaTotal: null,
        analyzedSummary: "",
        createdAt: new Date().toISOString()
      }
    }));
  };

  // تطبيق شغل محفوظ (من آخر حفظ أو من نسخة قديمة)
  const applySaved = (saved: any) => {
    lastPlan.current = saved.project.floorPlanImage;
    setItems(saved.items || []);
    setMetersPerWidth(saved.metersPerWidth ?? null);
    setWallHeight(saved.wallHeight || "");
    setThickness(saved.thickness || 10);
    setCircuits(saved.circuits || DEFAULT_CIRCUITS);
    setMaterials(saved.materials || DEFAULT_MATERIALS);
    setMepData(saved.mepData || {});
    setNumbers(saved.numbers || {});
    setNotesByStep(saved.notesByStep || {});
    setState((prev) => ({
      ...prev,
      currentStepIndex: saved.currentStepIndex || 0,
      project: { ...prev.project, ...saved.project },
      steps: { ...prev.steps, ...saved.steps }
    }));
  };

  // استرجاع آخر حفظ للمشروع
  const loadSaved = async (projectId: string) => {
    loadingProject.current = projectId;
    baseline.current = null;
    baseUpdatedAt.current = null;
    setReady(false);
    setDirty(false);
    setConflict(false);
    setSaveError("");
    setVersions(null);
    setSavedAt(null);
    setLoadingSaved(true);
    try {
      const res = await fetch(`/api/shop-drawings/state?projectId=${encodeURIComponent(projectId)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      const saved = body.saved ? await unpackImages(body.saved) : null;
      if (loadingProject.current !== projectId) return;
      if (saved) applySaved(saved);
      baseUpdatedAt.current = body.updatedAt;
      setSavedAt(body.updatedAt);
      setReady(true);
    } catch (err: any) {
      console.error(err);
      alert(`تعذر استرجاع الشغل المحفوظ: ${err.message}\nالحفظ التلقائي متوقف. حدّث الصفحة.`);
    } finally {
      if (loadingProject.current === projectId) setLoadingSaved(false);
    }
  };

  const buildData = async () => {
    const { floorPlanImage, referenceLayoutImage, furnitureReferenceImage, ...project } = state.project;
    const plan = floorPlanImage?.startsWith("data:") ? await toSizedDataUrl(floorPlanImage, 3000) : floorPlanImage;
    const steps = Object.fromEntries(Object.entries(state.steps).map(([code, step]) => [code, { ...step, resultImage: null }]));
    const data = {
      items, metersPerWidth, wallHeight, thickness, notesByStep, steps, circuits, materials, mepData, numbers,
      currentStepIndex: state.currentStepIndex,
      project: { ...project, floorPlanImage: plan }
    };
    return packImages(data, selectedProjectId); // الصور تذهب إلى Google Drive
  };

  const handleSave = async (manual = true): Promise<boolean> => {
    if (saving || loadingSaved || !selectedProjectId) return false;
    let force = false;
    if (conflict || !ready) {
      if (!manual || !window.confirm("النسخة المحفوظة اتغيرت أو لم تُسترجع. تكتب فوقها بالشغل الحالي؟")) return false;
      force = true;
    }
    const current = signature;
    setSaving(true);
    setSaveError("");
    try {
      const res = await fetch("/api/shop-drawings/state", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId: selectedProjectId, data: await buildData(), baseUpdatedAt: baseUpdatedAt.current, force })
      });
      const body = await res.json().catch(() => ({ error: "حجم البيانات أكبر من المسموح." }));
      if (body.conflict) setConflict(true);
      if (!res.ok) throw new Error(body.error);
      baseUpdatedAt.current = body.updatedAt;
      baseline.current = current;
      failed.current = "";
      setSavedAt(body.updatedAt);
      setDirty(false);
      setConflict(false);
      setReady(true);
      return true;
    } catch (err: any) {
      failed.current = current;
      setSaveError(err.message);
      if (manual) alert(`فشل الحفظ: ${err.message}`);
      return false;
    } finally {
      setSaving(false);
    }
  };

  const hasPlanWork = () => items.length > 0 || Object.entries(state.steps).some(([code, step]) => code !== "GD-ELV-01" && step.elements?.length);

  const saveVersion = async (label: string) => {
    if (!selectedProjectId) return;
    const res = await fetch("/api/shop-drawings/versions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectId: selectedProjectId, label, data: await buildData() })
    });
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || "تعذر حفظ النسخة.");
  };

  const toggleVersions = async () => {
    if (versions) return setVersions(null);
    const res = await fetch(`/api/shop-drawings/versions?projectId=${encodeURIComponent(selectedProjectId)}`);
    const body = await res.json();
    if (!res.ok) return alert(body.error);
    setVersions(body.result || []);
  };

  const restoreVersion = async (id: string) => {
    if (!window.confirm("استرجاع هذه النسخة؟ الشغل الحالي هيتحفظ كنسخة قبلها.")) return;
    try {
      await saveVersion("قبل الاسترجاع");
      const res = await fetch(`/api/shop-drawings/versions?id=${encodeURIComponent(id)}`);
      const body = await res.json();
      if (!res.ok) throw new Error(body.error);
      applySaved(await unpackImages(body.result.data));
      setVersions(null);
    } catch (err: any) {
      alert(`تعذر الاسترجاع: ${err.message}`);
    }
  };

  // قبل استبدال المسقط: تأكيد ونسخة احتياطية
  const confirmPlanChange = () => {
    if (!hasPlanWork()) return true;
    if (!window.confirm("تغيير المسقط هيمسح الرسم في كل لوحات المسقط (الديكورات تفضل). تكمل؟")) return false;
    saveVersion("قبل تغيير المسقط").catch((err) => alert(`لم تُحفظ نسخة احتياطية: ${err.message}`));
    return true;
  };

  const handleProjectSelect = async (e: React.ChangeEvent<HTMLSelectElement>) => {
    const pid = e.target.value;
    if (dirty && !(await handleSave(false)) && !window.confirm("التغييرات الأخيرة لم تُحفظ. تنتقل لمشروع آخر؟")) return;
    setSelectedProjectId(pid);
    const found = projectsList.find((item) => item.id === pid);
    if (found) {
      applyProjectData(found);
    }
  };

  const currentStepCode = SHOP_DRAWING_STEPS_ORDER[state.currentStepIndex] || SHOP_DRAWING_STEPS_ORDER[0];
  const currentStepDef = SHOP_DRAWINGS_PROMPTS[currentStepCode];
  const currentStepState: ShopDrawingStepState = state.steps[currentStepCode] || {
    code: currentStepCode,
    titleAr: currentStepDef?.titleAr || "",
    titleEn: currentStepDef?.titleEn || "",
    category: currentStepDef?.category || "architectural",
    status: "not_started",
    userPrompt: currentStepDef?.defaultPrompt || "",
    notes: "",
    resultImage: null,
    generatedAt: null,
    approvedAt: null,
    revision: 1
  };

  const updateProjectField = (
    field:
      | "unitArea"
      | "unitComponents"
      | "titleBlockProject"
      | "titleBlockBlock"
      | "titleBlockModel"
      | "titleBlockOwner",
    value: string
  ) => {
    setState((prev) => ({
      ...prev,
      project: {
        ...prev.project,
        [field]: value,
        ...(field === "titleBlockProject" ? { projectName: value } : {}),
        ...(field === "titleBlockOwner" ? { clientName: value } : {})
      }
    }));
  };

  const handleProjectImageUpload = (
    field: "floorPlanImage" | "referenceLayoutImage" | "furnitureReferenceImage"
  ) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (field === "floorPlanImage" && !confirmPlanChange()) {
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const resultStr = reader.result as string;
      setState((prev) => ({
        ...prev,
        steps: field === "floorPlanImage" ? resetResults(prev.steps) : prev.steps,
        project: {
          ...prev.project,
          [field]: resultStr,
          ...(field === "floorPlanImage" ? { analyzedAreaTotal: null, analyzedSummary: "" } : {})
        }
      }));
      if (field === "floorPlanImage") setAreaMismatchNote("");
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const clearProjectImage = (
    field: "floorPlanImage" | "referenceLayoutImage" | "furnitureReferenceImage"
  ) => {
    if (field === "floorPlanImage" && !confirmPlanChange()) return;
    setState((prev) => ({
      ...prev,
      steps: field === "floorPlanImage" ? resetResults(prev.steps) : prev.steps,
      project: {
        ...prev.project,
        [field]: null,
        ...(field === "floorPlanImage" ? { analyzedAreaTotal: null, analyzedSummary: "" } : {})
      }
    }));
    if (field === "floorPlanImage") setAreaMismatchNote("");
  };

  const parseAreaValue = (raw?: string | number | null): number => {
    if (raw === null || raw === undefined) return 0;
    const match = String(raw).match(/[\d]+(?:\.[\d]+)?/);
    return match ? Number(match[0]) : 0;
  };

  const parseDimensionsArea = (dim?: string): number => {
    if (!dim) return 0;
    const nums = String(dim).match(/[\d]+(?:\.[\d]+)?/g);
    if (!nums || nums.length < 2) return 0;
    return Number(nums[0]) * Number(nums[1]);
  };

  const declaredAreaNum = parseAreaValue(state.project.unitArea);
  const analyzedAreaNum = state.project.analyzedAreaTotal ?? null;
  const areaDiff =
    declaredAreaNum > 0 && analyzedAreaNum && analyzedAreaNum > 0
      ? Math.abs(declaredAreaNum - analyzedAreaNum)
      : 0;
  const hasAreaMismatch =
    declaredAreaNum > 0 &&
    Boolean(analyzedAreaNum && analyzedAreaNum > 0) &&
    areaDiff >= Math.max(5, declaredAreaNum * 0.08);

  const getLightProjectMeta = () => ({
    projectName: state.project.projectName,
    clientName: state.project.clientName,
    unitCode: state.project.unitCode,
    unitArea: state.project.unitArea,
    unitComponents: state.project.unitComponents,
    unitLocation: state.project.unitLocation,
    titleBlockProject: state.project.titleBlockProject,
    titleBlockBlock: state.project.titleBlockBlock,
    titleBlockModel: state.project.titleBlockModel,
    titleBlockOwner: state.project.titleBlockOwner
  });

  const handleAnalyzeFloorplan = async () => {
    if (!state.project.floorPlanImage) {
      alert("يرجى إرفاق صورة المسقط المعماري أولاً.");
      return;
    }

    setAnalyzingPlan(true);
    try {
      const res = await fetch("/api/ai/shop-drawings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "analyze_floorplan",
          imageBase64: await toSizedDataUrl(state.project.floorPlanImage),
          referenceLayoutImageBase64: state.project.referenceLayoutImage
            ? await toSizedDataUrl(state.project.referenceLayoutImage, 1200)
            : null,
          projectData: getLightProjectMeta()
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل التحليل الذكي.");

      const analysisText: string = data.analysis || "";
      let estimatedTotal: number | null = null;
      let mismatchFromAi = "";
      let doorsCount: number | undefined;
      let windowsCount: number | undefined;

      const jsonMatch = analysisText.match(/```json\s*([\s\S]*?)```/i);
      if (jsonMatch?.[1]) {
        try {
          const parsed = JSON.parse(jsonMatch[1].trim());
          if (typeof parsed.estimatedTotalArea === "number" && parsed.estimatedTotalArea > 0) {
            estimatedTotal = Math.round(parsed.estimatedTotalArea * 10) / 10;
          } else if (Array.isArray(parsed.rooms)) {
            const sum = parsed.rooms.reduce((acc: number, room: any) => {
              const direct = parseAreaValue(room?.area);
              const fromDims = parseDimensionsArea(room?.dimensions);
              return acc + (direct > 0 ? direct : fromDims);
            }, 0);
            if (sum > 0) estimatedTotal = Math.round(sum * 10) / 10;
          }
          if (typeof parsed.areaMismatchNote === "string" && parsed.areaMismatchNote.trim()) {
            mismatchFromAi = parsed.areaMismatchNote.trim();
          }
          if (typeof parsed.doorsCount === "number") doorsCount = parsed.doorsCount;
          if (typeof parsed.windowsCount === "number") windowsCount = parsed.windowsCount;
        } catch {
          // تجاهل أخطاء تحليل JSON واستمر بعرض الملخص النصي
        }
      }

      setAreaMismatchNote(mismatchFromAi);
      setState((prev) => ({
        ...prev,
        project: {
          ...prev.project,
          analyzedAreaTotal: estimatedTotal,
          analyzedSummary: analysisText
        },
        furnitureApproval: {
          ...prev.furnitureApproval,
          doorsCount: doorsCount ?? prev.furnitureApproval.doorsCount,
          windowsCount: windowsCount ?? prev.furnitureApproval.windowsCount
        }
      }));

      const mismatchDetected =
        declaredAreaNum > 0 &&
        estimatedTotal &&
        estimatedTotal > 0 &&
        Math.abs(declaredAreaNum - estimatedTotal) >= Math.max(5, declaredAreaNum * 0.08);

      if (mismatchDetected) {
        alert(
          `⚠️ تم تحليل المسقط المعماري، مع رصد اختلاف في المساحة!\nالمساحة المعلنة: ${declaredAreaNum} م²\nالمساحة المستخرجة من المسقط: ${estimatedTotal} م²\nيرجى مراجعة الأبعاد أو المساحة المعلنة.`
        );
      } else {
        alert("✨ تم تحليل المسقط المعماري بنجاح واستخراج بيانات الفراغات الهندسية!");
      }
    } catch (err: any) {
      console.error(err);
      alert(`خطأ: ${err.message}`);
    } finally {
      setAnalyzingPlan(false);
    }
  };

  // الأساس المعتمد: تعديلات GD-ARC-00 ثم فرش GD-FUR-01 تظهر تحت اللوحات التالية
  const underlayFor = (code: string) => {
    const index = SHOP_DRAWING_STEPS_ORDER.indexOf(code);
    return ["GD-ARC-00", "GD-FUR-01", "GD-EQP-01", ...(code === "GD-GYP-01" ? ["GD-ELC-01"] : []), ...(code === "GD-FLR-01" ? ["GD-PLM-01"] : [])].flatMap((baseCode) => {
      const base = state.steps[baseCode];
      if (SHOP_DRAWING_STEPS_ORDER.indexOf(baseCode) >= index || base?.status !== "approved") return [];
      return (base.elements || []).filter((e) =>
        baseCode === "GD-ARC-00" ? e.type === "wall" || e.type === "opening" : code === "GD-WAL-01" && baseCode !== "GD-ARC-00"
          ? baseCode === "GD-FUR-01" && (e.kind === "room" || ["kitchen_counter", "sink", "stove", "toilet", "basin", "shower"].includes(e.kind))
          : code === "GD-FLR-01" && baseCode !== "GD-ARC-00"
          ? baseCode === "GD-FUR-01"
            ? e.kind === "room" || ["kitchen_counter", "sink", "stove", "toilet", "basin", "shower"].includes(e.kind)
            : e.kind.startsWith("pl_fd")
          : baseCode === "GD-FUR-01" || (baseCode === "GD-ELC-01" ? ELEC[e.kind]?.group === "light" : e.type === "furniture" && !(code === "GD-HVC-01" && e.kind === "ac_unit"))
      );
    });
  };
  const layer = (e: CadElement) => (e.type === "furniture" ? 3 : e.type === "opening" ? 2 : e.kind === "new" ? 1 : 0);
  const underlay = underlayFor(currentStepCode).sort((a, b) => layer(a) - layer(b));

  const handleGenerateDrawing = async () => {
    const code = currentStepCode;
    const plan = state.project.floorPlanImage;
    if (!plan) {
      alert("يرجى إرفاق صورة المسقط المعماري أولاً.");
      return;
    }
    const userNotes = notesByStep[code] || "";

    setGeneratingDrawing(true);
    try {
      const promptToUse = customPromptInput || compileShopDrawingPrompt(
        code,
        state.project,
        userNotes,
        currentStepState.userPrompt
      );
      const { referenceLayoutImage, furnitureReferenceImage } = state.project;

      const res = await fetch("/api/ai/shop-drawings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "generate_drawing_data",
          drawingCode: code,
          userNotes,
          baseElements: underlay,
          prompt: promptToUse,
          imageBase64: await toSizedDataUrl(plan),
          referenceLayoutImageBase64: referenceLayoutImage ? await toSizedDataUrl(referenceLayoutImage, 1200) : null,
          furnitureReferenceImageBase64:
            code === "GD-FUR-01" && furnitureReferenceImage ? await toSizedDataUrl(furnitureReferenceImage, 1200) : null,
          projectData: getLightProjectMeta()
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل التوليد.");

      setState((prev) => {
        if (prev.project.floorPlanImage !== plan) return prev; // تغير المسقط أثناء التوليد
        return {
          ...prev,
          steps: {
            ...prev.steps,
            [code]: {
              ...prev.steps[code],
              status: "generated",
              elements: data.elements || [],
              tables: data.tables || [],
              warnings: data.warnings || [],
              resultImage: plan,
              generatedAt: new Date().toISOString(),
              approvedAt: null
            }
          }
        };
      });

      alert(`تم توليد لوحة (${SHOP_DRAWINGS_PROMPTS[code]?.titleAr}): ${data.elements?.length || 0} عنصر مرسوم. راجعها قبل الاعتماد.`);
    } catch (err: any) {
      console.error(err);
      alert(`خطأ: ${err.message}`);
    } finally {
      setGeneratingDrawing(false);
    }
  };

  useEffect(() => {
    if (lastPlan.current && lastPlan.current !== state.project.floorPlanImage) {
      setMetersPerWidth(null);
      setItems([]);
      setTool(null);
    }
    lastPlan.current = state.project.floorPlanImage;
  }, [state.project.floorPlanImage]);
  useEffect(() => setTool(null), [currentStepCode]);
  useEffect(() => {
    const exit = (e: KeyboardEvent) => e.key === "Escape" && setTool(null);
    window.addEventListener("keydown", exit);
    return () => window.removeEventListener("keydown", exit);
  }, []);

  const pixelLength = (points: CadElement["points"]) =>
    planSize
      ? Math.hypot(((points[1].x - points[0].x) / 1000) * planSize.w, ((points[1].y - points[0].y) / 1000) * planSize.h)
      : 0;

  const elementId = (item: ArcItem) => `GD-ARC-00-${item.id}`;
  const elementOf = (item: ArcItem) => state.steps["GD-ARC-00"]?.elements?.find((e) => e.id === elementId(item));
  // undefined = لم يُرسم، null = لا يوجد مقياس
  const measured = (item: ArcItem) => {
    const element = elementOf(item);
    if (!element) return undefined;
    return metersPerPx ? pixelLength(element.points) * metersPerPx : null;
  };
  const arcIssues = [
    ...findConflicts(items, measured),
    ...(items.length && !metersPerPx ? ["لم يُضبط المقياس، فالأطوال غير محسوبة."] : [])
  ];
  const activeItem = items.find((i) => i.id === tool);
  const activeKind = activeItem?.kind;

  const isFurniture = currentStepCode === "GD-FUR-01";
  const isEquipment = currentStepCode === "GD-EQP-01";
  const isElectrical = currentStepCode === "GD-ELC-01";
  const isPlumbing = currentStepCode === "GD-PLM-01";
  const piping = state.steps["GD-PLM-01"]?.elements || [];
  const plumbNotes = notesByStep["GD-PLM-01"] ?? "اختبار ضغط لخطوط التغذية قبل التبليط.\nميل مواسير الصرف لا يقل عن 1.5%.\nنقاط الغسالة وغسالة الأطباق بمحبس وسيفون مستقل.\nمطابقة ارتفاعات التأسيس مع موديلات الأجهزة المختارة.";
  const isMep = currentStepCode in MEP;
  const mepItems = state.steps[currentStepCode]?.elements || [];
  const mepItem = isMep ? MEP[currentStepCode][mepForm.kind] : undefined;
  // حوائط السيراميك مع المخارج من السباكة والكهرباء ومناسيب السقف المعتمدة
  const approvedElements = (code: string) => (state.steps[code]?.status === "approved" ? state.steps[code].elements || [] : []);
  const walls: Wall[] = currentStepCode === "GD-WAL-01" && metersPerPx && planSize
    ? buildWalls(
        mepItems,
        [...approvedElements("GD-PLM-01").filter((e) => e.type === "symbol" && e.height), ...approvedElements("GD-ELC-01").filter((e) => e.type === "symbol" && e.height)],
        approvedElements("GD-GYP-01").filter((e) => e.type === "zone"),
        { x: (planSize.w / 1000) * metersPerPx, y: (planSize.h / 1000) * metersPerPx }
      )
    : [];
  const isDecor = currentStepCode === "GD-ELV-01";
  // صفحات الديكور على ورق أبيض: لا تعتمد على المسقط
  const lines = (value: string) => value.split("\n").filter((l) => l.trim());
  const decorPages = () => {
    if (!isDecor) return [];
    const counters: Record<string, number> = {};
    return mepItems.flatMap((unit): { svg: string; heading: string; number?: string; planW?: number; scaleText?: string; notes?: string[]; tables?: SheetTable[]; sections?: { title: string; lines: string[] }[]; legend?: { label: string; code?: string; color?: string; dashed?: boolean }[]; unitId?: string; tab?: string }[] => {
      const molding = unit.data?.type === "molding";
      const kind = unit.data?.type || "tv";
      const type = DECOR_TYPES[kind];
      const n = (counters[kind] = (counters[kind] || 0) + 1);
      const base = (type?.number || (molding ? "GD-DEC-10" : numbers["GD-ELV-01"] || "GD-DEC-09")) + (n > 1 ? `-${n}` : "");
      const images = decorImages(unit);
      const imagePage = images ? [{ svg: images, heading: "REFERENCE & 3D VIEW", number: `${base}/3D`, planW: 290, notes: ["التصور للشكل العام فقط، والتنفيذ بمقاسات رسم التصنيع."] }] : [];
      if (molding) {
        return [{
          unitId: unit.id, tab: "الرسم التنفيذي", svg: withDims(moldingDrawing(unit), unit), heading: "WALL MOLDING & BOISERIE SHOP DRAWING", number: base, scaleText: `1:${moldingScale(unit)}`,
          tables: moldingTables(unit),
          legend: [
            { label: "إطار مزدوج", code: "▣" }, { label: "مخرج أباليك", code: "EL-01" }, { label: "بريزة كهرباء", code: "S" },
            { label: "قطاع / تفصيلة", code: "DET" }, { label: "محور التماثل", color: "#b91c1c", dashed: true }
          ],
          sections: [
            { title: "خطوات التنفيذ", lines: MOLDING_STEPS },
            { title: "التنسيق", lines: ["تمركز مخارج الأباليك (+1.65 م) والبرايز حسب لوحة الكهرباء GD-ELC-03.", "خامات مقاومة للرطوبة عند اللزوم [REV].", "مطابقة أبعاد البانوهات مع الأبواب والحوائط الفعلية.", "الكرنيشة حسب منسوب GD-CLG-05 والوزر حسب AFF من GD-TL-07."] }
          ]
        }, ...imagePage.map((x) => ({ ...x, unitId: unit.id, tab: "3D" }))];
      }
      const parts = readParts(unit);
      const scales = decorScales(unit);
      // صف واحد لكل كود: المقاس للقطعة وعدد تكرارها
      const rows = new Map<string, string[]>();
      parts.forEach((x, i) => {
        const code = partCode(parts, i, type?.prefix || "WD");
        const count = parts.filter((o) => o.name === x.name).length;
        const size = `\u2066${x.w * 10}×${x.h * 10}×${x.d * 10}${count > 1 ? ` (×${count})` : ""}\u2069`;
        if (!rows.has(code)) rows.set(code, [code, x.name, x.material, x.spec ? `${size} ${x.spec}` : size]);
      });
      const schedule = [...Array.from(rows.values()).sort((a, b) => a[0].localeCompare(b[0])), ...(type?.extra || [])];
      return [{
        unitId: unit.id, tab: "الرسم التنفيذي", svg: withDims(decorDrawing(unit, []), unit), heading: type?.title || "TV UNIT & WALL DECOR SHOP DRAWING", number: base, scaleText: `1:${scales.front} / 1:${scales.section}`,
        tables: [{ title: "جدول المكونات والخامات", headers: ["الكود", "المكوّن", "الخامة والتشطيب", "المقاس مم / المواصفة"], widths: [11, 21, 39, 29], rows: schedule }],
        sections: [
          { title: "ملاحظات الأبعاد والسماكات", lines: dimensionNotes(unit).slice(0, 7) },
          { title: "تنسيق الكهرباء والإضاءة", lines: lines(unit.data?.mep ?? (type ? type.mep.join("\n") : DEFAULT_MEP_NOTES)) },
          { title: "ملاحظات التنفيذ", lines: type?.notes || ["كل المقاسات تراجع بالموقع قبل التصنيع.", "تثبيت الكونسول على حائط إنشائي بكوابيل تحمل ثقيل.", "معالجة الأخشاب ضد الحريق حسب الاعتماد [REV]."] }
        ]
      }, {
        unitId: unit.id, tab: "تفريد القطع", svg: `<svg viewBox="0 0 274 236"></svg>`, heading: "CUTTING LIST", number: `${base}/C`,
        notes: ["تفريد مبدئي (سم) يراجعه النجار مع مقاسات الموقع."],
        tables: [{ title: "تفريد القطع", headers: ["القطعة", "الجزء", "طول", "عرض", "عدد"], widths: [34, 30, 13, 13, 10], rows: cutList(parts, Number(unit.data?.thickness) || 1.8) }]
      }, ...imagePage.map((x) => ({ ...x, unitId: unit.id, tab: "3D" }))];
    });
  };
  const mepNotes = notesByStep[currentStepCode] ?? (isDecor
    ? "كل المقاسات تراجع بالموقع قبل بدء التصنيع.\nتثبيت الكونسول على الحائط الإنشائي بكوابيل تحمل ثقيل.\nأخشاب معالجة ضد الحريق حسب الاعتماد [REV].\nالتنسيق مع إضاءة السقف."
    : currentStepCode === "GD-WAL-01"
    ? "تأكيد مقاسات البلاط وارتفاع الكسوة من العينة والسقف المعتمدين.\nالقصّات حول المخارج تنفذ بالقرص المخصص دون تغيير مواقعها.\nزوايا معدنية للأركان الخارجية ونهايات البلاط [REV]."
    : currentStepCode === "GD-FLR-01"
    ? "تأكيد مقاسات البلاط والفواصل من العينة المعتمدة قبل التوريد.\nمراجعة المقاسات الصافية بالموقع قبل التوقيع.\nميول الأرضيات ناحية الصفايات حسب لوحة السباكة."
    : currentStepCode === "GD-HVC-01"
    ? "التركيب طبقاً لتعليمات الشركة المصنعة.\nاختبار ضغط لمواسير النحاس قبل العزل [REV].\nميل مستمر لصرف التكثيف لا يقل عن 1%."
    : "معاينة الموقع وتحديد منسوب AFF.\nتوقيع منسوب السقف على الحوائط.\nتثبيت الزوايا المحيطية.\nتثبيت التعليقات في السقف الخرساني.\nتركيب القطاعات الرئيسية.\nتركيب القطاعات الفرعية كل 600 مم.\nمراجعة المنسوب والاستواء وتمديدات MEP.\nتدعيم الفتحات ومستقل للأحمال الثقيلة.\nتركيب الألواح بفواصل متخالفة (MR بالمطبخ والحمام).\nشريط الفواصل والمعجون.\nمعاينة نهائية قبل الإغلاق.");
  const isManual = isMep || isFurniture || isEquipment || isElectrical || isPlumbing || currentStepCode === "GD-ARC-00";
  const wiring = state.steps["GD-ELC-01"]?.elements || [];
  const elecNotes = notesByStep["GD-ELC-01"] ?? "كل الإنارة 4000K.\nالمفاتيح على ارتفاع 120 سم والبرايز 30 سم ما لم يذكر غير ذلك.\nدوائر الحمام والخارجية على قاطع تسريب أرضي 30mA.";
  const furSheet = state.steps["GD-FUR-01"]?.elements || [];
  const pieces = furSheet.filter((e) => e.type === "furniture");
  const devices = state.steps["GD-EQP-01"]?.elements || [];
  const sheetElements = isMep ? mepItems : isPlumbing ? piping : isElectrical ? wiring : isEquipment ? devices : furSheet;
  const movingPiece = tool?.startsWith("move:") ? sheetElements.find((e) => `move:${e.id}` === tool) : undefined;
  const width = Number(dims.w.replace(",", "."));
  const depth = Number(dims.d.replace(",", "."));

  const setSheet = (code: string, change: (list: CadElement[]) => CadElement[]) =>
    setState((prev) => {
      const step = prev.steps[code];
      const elements = change(step.elements || []);
      return {
        ...prev,
        steps: {
          ...prev.steps,
          [code]: {
            ...step,
            status: elements.length ? "generated" : "not_started",
            approvedAt: null,
            revision: step.status === "approved" ? step.revision + 1 : step.revision,
            resultImage: prev.project.floorPlanImage,
            elements
          }
        }
      };
    });
  const setUnitData = (id: string, data: Record<string, string>) =>
    setSheet("GD-ELV-01", (list) => list.map((e) => {
      if (e.id !== id) return e;
      const { width, room, ...rest } = data;
      return { ...e, size: width ?? e.size, room: room ?? e.room, data: { ...e.data, ...rest } };
    }));
  const setPieces = (change: (list: CadElement[]) => CadElement[]) => setSheet("GD-FUR-01", change);

  const manualTool = (): DrawTool | null => {
    if (tool === "scale") return { type: "zone", kind: "ceiling_recessed" };
    if (tool === "note:dim" || tool === "measure") return { type: "dimension", kind: "dimension" };
    if (tool?.startsWith("note:")) return { type: "label", kind: "label", box: { w: 0, h: 0 } };
    if (!metersPerWidth || !planSize) return null;
    if (movingPiece) {
      const [a, b] = movingPiece.points;
      return { type: movingPiece.type as DrawTool["type"], kind: movingPiece.kind, rotation: movingPiece.rotation, box: { w: b.x - a.x, h: b.y - a.y } };
    }
    if (tool === "mep" && mepItem) {
      const kind = mepForm.kind;
      if (mepItem.shape === "run") return { type: "run", kind, chain: mepItem.chain };
      if (mepItem.shape === "zone") return { type: "zone", kind };
      if (mepItem.shape === "box") return { type: "furniture", kind, box: footprint(mepItem.w!, mepItem.d!, 0, metersPerWidth, planSize) };
      return { type: "symbol", kind, box: { w: 0, h: 0 } };
    }
    if (tool === "plumb" && isPlumbing) {
      return PLUMB[plumb.kind].group === "pipe"
        ? { type: "run", kind: plumb.kind, chain: true }
        : { type: "symbol", kind: plumb.kind, box: { w: 0, h: 0 } };
    }
    if (tool === "elec" && isElectrical) {
      if (elec.kind === "el_led") {
        const length = Number(elec.length);
        return { type: "run", kind: "led", box: length > 0 ? footprint(length, 0, rotation, metersPerWidth, planSize) : undefined };
      }
      return { type: "symbol", kind: elec.kind, rotation, box: { w: 0, h: 0 } };
    }
    if (tool === "eq" && isEquipment) {
      const item = EQUIPMENT[equipment.key];
      const [w, d, length] = [equipment.w, equipment.d, equipment.length].map(Number);
      if (item.kind === "led") {
        return { type: "run", kind: "led", box: length > 0 ? footprint(length, 0, rotation, metersPerWidth, planSize) : undefined };
      }
      const box = w > 0 && d > 0 ? footprint(w, d, rotation, metersPerWidth, planSize) : undefined;
      if (item.kind.startsWith("ceiling")) return { type: "zone", kind: item.kind, box };
      return box ? { type: "furniture", kind: item.kind, rotation, box } : null;
    }
    if (tool === "draw") return { type: "furniture", kind: "generic" };
    if (tool !== "place" || !(width > 0 && depth > 0)) return null;
    const box = footprint(width, depth, rotation, metersPerWidth, planSize);
    return { type: "furniture", kind: FURNITURE_PRESETS[preset]?.kind || "generic", rotation, box };
  };
  const drawTool: DrawTool | null = isFurniture || isEquipment || isElectrical || isPlumbing || isMep
    ? manualTool()
    : currentStepCode === "GD-ARC-00" && tool === "scale"
    ? { type: "zone", kind: "ceiling_recessed" }
    : currentStepCode === "GD-ARC-00" && activeKind
    ? { type: activeKind === "door" || activeKind === "window" ? "opening" : "wall", kind: activeKind }
    : null;

  const setArcElements = (change: (elements: CadElement[]) => CadElement[]) =>
    setState((prev) => {
      const step = prev.steps["GD-ARC-00"];
      const elements = change(step.elements || []);
      return {
        ...prev,
        steps: {
          ...prev.steps,
          "GD-ARC-00": {
            ...step,
            status: elements.length ? "generated" : "not_started",
            approvedAt: null,
            revision: step.status === "approved" ? step.revision + 1 : step.revision,
            resultImage: prev.project.floorPlanImage,
            elements
          }
        }
      };
    });

  const eraseItem = (item: ArcItem) => {
    if (tool === item.id) setTool(null);
    setArcElements((list) => list.filter((e) => e.id !== elementId(item)));
  };

  // بعد ضبط المقياس تُعاد كل القطع المرسومة لمقاسها الحقيقي حول مركزها
  const resizePlaced = (newMetersPerWidth: number, plan: { w: number; h: number }) =>
    setState((prev) => {
      const steps = { ...prev.steps };
      for (const code of ["GD-FUR-01", "GD-EQP-01"]) {
        const elements = (steps[code]?.elements || []).map((e) => {
          if (e.type !== "furniture") return e;
          const device = Object.values(EQUIPMENT).find((d) => d.kind === e.kind);
          const typed = (e.size?.match(/\d+(\.\d+)?/g) || []).map(Number);
          const [w, d] = typed.length === 2 ? typed : device ? [device.w, device.d] : [0, 0];
          if (!(w > 0 && d > 0)) return e;
          return { ...e, points: boxAt(centerOf(e), footprint(w, d, e.rotation || 0, newMetersPerWidth, plan)) };
        });
        if (steps[code]) steps[code] = { ...steps[code], elements };
      }
      // فراغات البلاط والأسقف: تحديث المقاس والمساحة بالمقياس الجديد
      const mpp = newMetersPerWidth / plan.w;
      for (const code of Object.keys(steps)) {
        steps[code] = {
          ...steps[code],
          elements: (steps[code].elements || []).map((e) => e.type !== "dimension" ? e : {
            ...e,
            text: `${(Math.hypot(((e.points[1].x - e.points[0].x) / 1000) * plan.w, ((e.points[1].y - e.points[0].y) / 1000) * plan.h) * mpp).toFixed(2)}m`
          })
        };
      }
      if (steps["GD-WAL-01"]) {
        steps["GD-WAL-01"] = {
          ...steps["GD-WAL-01"],
          elements: (steps["GD-WAL-01"].elements || []).map((e) => e.kind !== "wl_wall" ? e : {
            ...e,
            size: (Math.hypot(((e.points[1].x - e.points[0].x) / 1000) * plan.w, ((e.points[1].y - e.points[0].y) / 1000) * plan.h) * mpp).toFixed(2)
          })
        };
      }
      for (const code of ["GD-FLR-01", "GD-GYP-01"]) {
        if (!steps[code]) continue;
        steps[code] = {
          ...steps[code],
          elements: (steps[code].elements || []).map((e) => {
            if (e.type !== "zone") return e;
            const wm = (Math.abs(e.points[1].x - e.points[0].x) / 1000) * plan.w * mpp;
            const hm = (Math.abs(e.points[1].y - e.points[0].y) / 1000) * plan.h * mpp;
            return { ...e, size: (wm * hm).toFixed(2), data: { ...e.data, wm: wm.toFixed(3), hm: hm.toFixed(3) } };
          })
        };
      }
      return { ...prev, steps };
    });

  const handleDraw = (points: CadElement["points"]) => {
    if (tool === "dim") {
      if (!metersPerPx || pixelLength(points) === 0) return;
      const text = `${(pixelLength(points) * metersPerPx).toFixed(2)}m`;
      setSheet(currentStepCode, (list) => [...list, { id: `dim-${Date.now()}`, type: "dimension", kind: "dimension", points, text }]);
      return;
    }
    if (tool === "measure") {
      if (metersPerPx && pixelLength(points) > 0) {
        alert(`الطول حسب المقياس الحالي: ${(pixelLength(points) * metersPerPx).toFixed(2)} م\nلو مختلف عن مقاس المسقط أعد ضبط المقياس.`);
        setTool(null);
      }
      return;
    }
    const isClick = pixelLength(points) === 0;
    if (tool === "scale") {
      if (isClick || !planSize) return;
      const dx = (Math.abs(points[1].x - points[0].x) / 1000) * planSize.w;
      const dy = (Math.abs(points[1].y - points[0].y) / 1000) * planSize.h;
      if (dx < 5 || dy < 5) return alert("انقر ركنين متقابلين (بالقُطر) لغرفة، وليس على خط واحد.");
      const answer = (window.prompt("مقاس الغرفة المكتوب على المسقط (م)، مثلاً: 3.5x4.6") || "")
        .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
        .replace(/[,٫]/g, ".");
      const [a, b] = (answer.match(/\d+(\.\d+)?/g) || []).map(Number);
      if (!(a > 0 && b > 0)) {
        if (answer) alert("اكتب المقاسين معاً، مثلاً 3.5x4.6");
        return;
      }
      // نجرب ترتيبي العرض والعمق ونأخذ المتوافق مع شكل المستطيل
      const options = [[a / dx, b / dy], [b / dx, a / dy]].map(([x, y]) => ({ mpp: (x + y) / 2, error: Math.abs(x - y) / Math.max(x, y) }));
      const best = options[0].error <= options[1].error ? options[0] : options[1];
      if (best.error > 0.15 && !window.confirm("المستطيل الذي حددته لا يتناسب مع هذا المقاس (قد تكون الأركان غير دقيقة). أستخدمه مع ذلك؟")) return;
      const next = best.mpp * planSize.w;
      setMetersPerWidth(next);
      resizePlaced(next, planSize);
      setTool(null);
      return;
    }
    if (isFurniture || isEquipment || isElectrical || isPlumbing || isMep) {
      const id = `${currentStepCode}-${Date.now()}`;
      const code = currentStepCode;
      if (movingPiece) {
        const moved = boxAt(centerOf({ ...movingPiece, points }), {
          w: movingPiece.points[1].x - movingPiece.points[0].x,
          h: movingPiece.points[1].y - movingPiece.points[0].y
        });
        setSheet(code, (list) => list.map((e) => (e.id === movingPiece.id ? { ...e, points: moved } : e)));
        setTool(null);
      } else if (tool === "note:dim") {
        if (isClick || !metersPerPx) return;
        const text = `${(pixelLength(points) * metersPerPx).toFixed(2)}m`;
        setSheet(code, (list) => [...list, { id, type: "dimension", kind: "dimension", points, text }]);
      } else if (tool === "note:room") {
        const { name, size } = noteForm;
        if (!name.trim()) return alert("اكتب اسم الفراغ أولاً.");
        const tag = String(furSheet.filter((e) => e.kind === "room").length + 1);
        const clean = size.replace(/[×*]/g, "x").replace(/[^0-9x.]/g, "");
        setSheet(code, (list) => [...list, { id, type: "label", kind: "room", points: [points[0]], tag, name: name.trim(), size: clean, rotation: noteForm.rotation }]);
        setNoteForm({ ...noteForm, name: "", size: "" });
        setTool(null);
      } else if (tool === "note:door" || tool === "note:window") {
        const door = tool === "note:door";
        const kind = door ? "door_tag" : "window_tag";
        setSheet(code, (list) => {
          // نفس المقاس يأخذ نفس الرقم (D1, D2...)
          const same = list.find((e) => e.kind === kind && e.size === noteForm.size);
          const tag = same?.tag || `${door ? "D" : "W"}${new Set(list.filter((e) => e.kind === kind).map((e) => e.tag)).size + 1}`;
          return [...list, { id, type: "label", kind, points: [points[0]], tag, size: noteForm.size }];
        });
      } else if (tool === "mep" && mepItem && planSize) {
        const { shape } = mepItem;
        if ((shape === "run" || shape === "zone") && (isClick || !metersPerPx)) return;
        const dx = (Math.abs(points[1].x - points[0].x) / 1000) * planSize.w * (metersPerPx || 0);
        const dy = (Math.abs(points[1].y - points[0].y) / 1000) * planSize.h * (metersPerPx || 0);
        const size = shape === "zone" ? (dx * dy).toFixed(2) : shape === "run" ? (pixelLength(points) * metersPerPx!).toFixed(2) : undefined;
        setSheet(code, (list) => [...list, {
          id, kind: mepForm.kind, size, rotation: 0, room: mepForm.room,
          data: { ...mepForm.data, ...(shape === "zone" ? { wm: dx.toFixed(3), hm: dy.toFixed(3) } : {}) },
          type: shape === "box" ? "furniture" : shape === "point" ? "symbol" : shape,
          points: shape === "point" ? [points[0], points[0]] : points,
          name: mepForm.kind.endsWith("custom") ? mepForm.name || "عنصر" : undefined,
          tag: shape === "run" && mepItem.chain && mepForm.kind !== "gy_cove" ? undefined : nextTag(list, mepItem.code)
        }]);
        if (shape === "zone" || isDecor) setTool(null);
      } else if (tool === "plumb") {
        const item = PLUMB[plumb.kind];
        const data = { wd: plumb.wd, dd: plumb.dd, slope: plumb.slope, to: plumb.to };
        if (item.group === "pipe") {
          if (isClick || !metersPerPx) return;
          const size = (pixelLength(points) * metersPerPx).toFixed(2);
          setSheet(code, (list) => [...list, { id, type: "run", kind: plumb.kind, points, size, spec: plumb.install, data }]);
        } else {
          setSheet(code, (list) => [...list, {
            id, type: "symbol", kind: plumb.kind, points: [points[0], points[0]], data,
            tag: nextRef(list, `${item.code}-`), size: item.size ? plumb.size : undefined, name: plumb.kind === "pl_custom" ? plumb.name || "عنصر" : undefined, room: plumb.room, spec: item.install ? plumb.install : undefined,
            height: item.height ? plumb.height : undefined
          }]);
        }
      } else if (tool === "elec") {
        const item = ELEC[elec.kind];
        const circuit = item.circuit ? elec.circuit : "";
        if (elec.kind === "el_led") {
          const typed = Number(elec.length);
          if (!(typed > 0) && (isClick || !metersPerPx)) return;
          const size = (typed > 0 ? typed : pixelLength(points) * metersPerPx!).toFixed(2);
          setSheet(code, (list) => [...list, { id, type: "run", kind: "el_led", points, size, room: circuit, text: `LED ${size}m` }]);
        } else {
          // room = رقم الدائرة، spec = مقاس علبة الماجيك. الأداة تظل مفعلة للنقاط التالية
          setSheet(code, (list) => [...list, {
            id, type: "symbol", kind: elec.kind, points: [points[0], points[0]], rotation,
            room: circuit, name: elec.kind === "el_custom" ? elec.name || "عنصر" : undefined, height: item.height ? elec.height : undefined, spec: item.box ? elec.box : undefined
          }]);
        }
      } else if (tool === "eq" && metersPerPx && planSize) {
        const item = EQUIPMENT[equipment.key];
        const ceiling = item.kind.startsWith("ceiling");
        const linear = item.kind === "led";
        const [w, d, length] = [equipment.w, equipment.d, equipment.length].map(Number);
        const typed = linear ? length > 0 : w > 0 && d > 0;
        if (!typed && isClick) return;
        const ltr = (value: string) => `\u2066${value}\u2069`;
        const acrossM = (Math.abs(points[1].x - points[0].x) / 1000) * planSize.w * metersPerPx;
        const downM = (Math.abs(points[1].y - points[0].y) / 1000) * planSize.h * metersPerPx;
        const meters = (typed ? length : pixelLength(points) * metersPerPx).toFixed(2);
        const size = linear ? meters : typed ? ltr(`${w} × ${d}`) : ltr(`${acrossM.toFixed(2)} × ${downM.toFixed(2)}`);
        setSheet(code, (list) => {
          const tag = nextRef(list, item.prefix);
          return [...list, {
            id, type: linear ? "run" : ceiling ? "zone" : "furniture", kind: item.kind, points, rotation, tag, size,
            name: equipment.key === "other" ? equipment.name || "عنصر" : undefined,
            text: linear ? `${tag} (${meters}m)` : undefined,
            room: equipment.room, spec: equipment.spec,
            height: ceiling || linear ? equipment.height : undefined
          }];
        });
        if (ceiling || linear) setTool(null);
      } else if (tool === "place" || tool === "draw") {
        const item = FURNITURE_PRESETS[preset] || { name: customName.trim() || "عنصر", kind: "generic" };
        let [w, d] = [width, depth];
        if (tool === "draw") {
          if (isClick || !metersPerPx || !planSize) return;
          w = Number(((Math.abs(points[1].x - points[0].x) / 1000) * planSize.w * metersPerPx).toFixed(2));
          d = Number(((Math.abs(points[1].y - points[0].y) / 1000) * planSize.h * metersPerPx).toFixed(2));
          setTool(null);
        }
        setSheet(code, (list) => [...list, {
          id, type: "furniture", kind: item.kind, name: item.name, points, rotation: tool === "draw" ? 0 : rotation,
          size: `\u2066${w} × ${d}\u2069`, text: preset < 0 ? item.name : undefined
        }]);
      }
      return;
    }
    if (!activeItem) return;
    const element: CadElement = {
      id: elementId(activeItem),
      tag: activeItem.tag,
      type: activeItem.kind === "door" || activeItem.kind === "window" ? "opening" : "wall",
      kind: activeItem.kind,
      points,
      thickness: 10
    };
    setArcElements((list) => [...list.filter((e) => e.id !== element.id), element]);
    setTool(null);
  };

  // جدول التعديلات من البنود والقياسات الفعلية
  const sheetTables = () => {
    if (isFurniture) return furnitureTables(furSheet);
    if (isEquipment) return equipmentTables(devices, pieces);
    if (isElectrical) return electricalTables(wiring, circuits);
    if (isPlumbing) {
      const scale = metersPerPx && planSize ? { x: (planSize.w / 1000) * metersPerPx, y: (planSize.h / 1000) * metersPerPx } : undefined;
      return plumbingTables(piping, materials, scale);
    }
    if (isDecor) return decorTables(mepItems);
    if (currentStepCode === "GD-WAL-01") return wallTables(walls, mepItems);
    if (isMep) return mepTables(currentStepCode, mepItems, mepData);
    if (currentStepCode !== "GD-ARC-00") return currentStepState.tables || [];
    const height = Number(wallHeight.replace(",", "."));
    const rows = items.map((item) => {
      const length = measured(item);
      const isWall = item.kind === "demolition" || item.kind === "new";
      return [
        `${item.tag} ${ARC_KINDS[item.kind].label}`,
        // المكان بدون كلمة النوع والمقاس المكررين في أعمدة أخرى
        item.location.replace(/^(هدم|إزالة|ازالة|بناء|إنشاء|انشاء)\s+/, "").replace(/\s*[\d٠-٩.,٫]+\s*(سم|متر|م)$/, "") || "-",
        length ? length.toFixed(2) : item.written ? `${item.written} (مكتوب)` : "-",
        height > 0 ? height.toFixed(2) : "-",
        isWall && length && height > 0 ? (length * height).toFixed(2) : "-"
      ];
    });
    return [{ title: "جدول التعديلات المعمارية", headers: ["البند", "المكان", "الطول", "ارتفاع", "م²"], rows }];
  };

  const deleteRow = (tableIndex: number, rowIndex: number) => {
    if (isMep) {
      const ids = (sheetTables() as SheetTable[])[tableIndex]?.ids?.[rowIndex] || [];
      if (ids.length) setSheet(currentStepCode, (list) => list.filter((e) => !ids.includes(e.id)));
      return;
    }
    if (isPlumbing) {
      const ids = (sheetTables() as SheetTable[])[tableIndex]?.ids?.[rowIndex] || [];
      if (ids.length) setSheet("GD-PLM-01", (list) => list.filter((e) => !ids.includes(e.id)));
      return;
    }
    if (isElectrical) {
      const ids = (sheetTables() as SheetTable[])[tableIndex]?.ids?.[rowIndex] || [];
      if (ids.length) setSheet("GD-ELC-01", (list) => list.filter((e) => !ids.includes(e.id)));
      return;
    }
    if (isFurniture || isEquipment) {
      const table = (sheetTables() as SheetTable[])[tableIndex];
      const ids = table?.ids?.[rowIndex] || [];
      if (!ids.length) return;
      // أجهزة المطبخ في لوحة التجهيزات مصدرها لوحة الفرش
      if (isFurniture) setPieces((list) => list.filter((e) => !ids.includes(e.id)));
      else if (devices.some((e) => ids.includes(e.id))) setSheet("GD-EQP-01", (list) => list.filter((e) => !ids.includes(e.id)));
      else alert("هذا البند من لوحة الفرش، احذفه من هناك.");
      return;
    }
    if (currentStepCode === "GD-ARC-00") {
      const item = items[rowIndex];
      eraseItem(item);
      setItems(items.filter((i) => i.id !== item.id));
      return;
    }
    const code = currentStepCode;
    setState((prev) => ({
      ...prev,
      steps: {
        ...prev.steps,
        [code]: {
          ...prev.steps[code],
          status: "generated",
          approvedAt: null,
          tables: (prev.steps[code].tables || []).map((table, t) =>
            t === tableIndex ? { ...table, rows: table.rows.filter((_, r) => r !== rowIndex) } : table
          )
        }
      }
    }));
  };

  const removeElement = (id: string) => {
    setHighlightId(null);
    setState((prev) => ({
      ...prev,
      steps: {
        ...prev.steps,
        [currentStepCode]: {
          ...prev.steps[currentStepCode],
          status: "generated",
          approvedAt: null,
          elements: (prev.steps[currentStepCode].elements || []).filter((e) => e.id !== id)
        }
      }
    }));
  };

  const handleApproveStep = () => {
    if (currentStepCode === "GD-ARC-00" && arcIssues.length && !window.confirm(`فيه تنبيهات:\n${arcIssues.join("\n")}\n\nتعتمد برضه؟`)) return;
    setState((prev) => ({
      ...prev,
      steps: {
        ...prev.steps,
        [currentStepCode]: {
          ...currentStepState,
          status: "approved",
          approvedAt: new Date().toISOString()
        }
      }
    }));
    setPendingVersion(`اعتماد ${currentStepDef?.titleAr || currentStepCode}`);
    alert(`✅ تم اعتماد لوحة (${currentStepDef?.titleAr}) رسمياً وجاهزيتها للطباعة وتصدير ملفات التنفيذ.`);
  };

  // بصمة الشغل (بدون الصور الطويلة) لمعرفة التغييرات غير المحفوظة
  const { floorPlanImage: planNow, referenceLayoutImage: _ref, furnitureReferenceImage: _fur, ...projectNow } = state.project;
  const signature = JSON.stringify(
    [items, metersPerWidth, wallHeight, thickness, notesByStep, state.steps, circuits, materials, mepData, numbers, projectNow, planNow],
    (_key, value) => (typeof value === "string" && value.length > 2000 ? `${value.length}:${value.slice(-40)}` : value)
  );

  useEffect(() => {
    if (!ready || !selectedProjectId) return;
    if (baseline.current === null) {
      baseline.current = signature;
      return;
    }
    if (signature === baseline.current) return setDirty(false);
    setDirty(true);
    if (saving || conflict || signature === failed.current) return;
    const timer = setTimeout(() => handleSave(false), 8000);
    return () => clearTimeout(timer);
  }, [signature, ready, saving, conflict]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (!pendingVersion) return;
    setPendingVersion("");
    saveVersion(pendingVersion).catch((err) => alert(`لم تُحفظ نسخة الاعتماد: ${err.message}`));
  }, [pendingVersion]);

  const saveToDrive = async (file: Blob, name: string) => {
    await uploadToDrive(file, { projectId: selectedProjectId, category: 2, name: `${name}.png` });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#020B1C] flex items-center justify-center text-[#D4AF37]">
        <div className="flex flex-col items-center gap-3 animate-pulse">
          <Layers size={40} className="animate-spin" />
          <span className="text-sm font-bold">جاري تحميل منظومة اللوحات التنفيذية (Shop Drawings)...</span>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#020B1C] text-gray-100 font-alexandria" dir="rtl">
      <Sidebar />
      <section className="lg:pr-sidebar">
      <div className="p-4 md:p-8 space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 bg-[#07132a] border border-[#D4AF37]/40 rounded-2xl p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#D4AF37]/5 rounded-full blur-3xl pointer-events-none" />
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-black px-2.5 py-1 rounded-lg bg-[#D4AF37]/10 text-[#D4AF37] border border-[#D4AF37]/30">
              GOLDEN DECORATION SHOP DRAWINGS HUB
            </span>
            <span className="text-xs text-gray-400">إدارة اللوحات التنفيذية الهندسية والديكورية المعتمدة</span>
          </div>
          <h1 className="text-xl md:text-2xl font-black text-[#D4AF37] flex items-center gap-2">
            <Building2 className="text-[#D4AF37]" size={26} /> المخططات التنفيذية (10 مراحل هندسية)
          </h1>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="flex-1 md:w-72">
            <label className="block text-[10px] text-gray-400 mb-1">اختر المشروع النشط:</label>
            <select
              value={selectedProjectId}
              onChange={handleProjectSelect}
              className="w-full h-10 bg-[#020B1C] border border-[#243556] text-[#F0E6D2] rounded-xl px-3 text-xs outline-none focus:border-[#D4AF37]"
            >
              {projectsList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.project_name} ({p.client_name || "عميل"})
                </option>
              ))}
            </select>
          </div>
          <div className="text-center">
            <GoldButton onClick={() => handleSave()} size="md">
              {saving ? "جاري الحفظ..." : loadingSaved ? "جاري الاسترجاع..." : "💾 حفظ الشغل"}
            </GoldButton>
            <span className={`block text-[10px] mt-1 ${saveError ? "text-red-400" : dirty ? "text-amber-300" : "text-emerald-400"}`}>
              {saveError ? `لم يُحفظ: ${saveError}` : dirty ? "تغييرات غير محفوظة (حفظ تلقائي بعد ثوان)" : savedAt ? `محفوظ: ${new Date(savedAt).toLocaleString("ar-EG")}` : ""}
            </span>
            <button type="button" onClick={toggleVersions} className="text-[11px] text-[#D4AF37] underline cursor-pointer">النسخ السابقة (الإصدار 24)</button>
            {versions && (
              <div className="mt-1 max-h-48 overflow-y-auto bg-[#020B1C] border border-[#243556] rounded-xl p-2 text-right space-y-1">
                {versions.length === 0 && <p className="text-[11px] text-gray-400">لا توجد نسخ بعد. تُحفظ مع كل اعتماد.</p>}
                {versions.map((v) => (
                  <button key={v.id} type="button" onClick={() => restoreVersion(v.id)} className="block w-full text-[11px] text-[#D4AF37] text-right cursor-pointer hover:underline">
                    {v.label} - {new Date(v.created_at).toLocaleString("ar-EG")}
                  </button>
                ))}
              </div>
            )}
          </div>
          <GoldButton onClick={() => router.push("/projects")} size="md">
            إدارة المشاريع
          </GoldButton>
        </div>
      </div>

      <PipelineStepNavigator
        currentStepCode={currentStepCode}
        stepsState={state.steps}
        onSelectStep={(code) => {
          const idx = SHOP_DRAWING_STEPS_ORDER.indexOf(code);
          if (idx !== -1) {
            setState((prev) => ({ ...prev, currentStepIndex: idx }));
          }
        }}
      />
      <details key={isDecor ? "decor" : "plan"} open={!isDecor}>
        <summary className={isDecor ? "cursor-pointer text-xs font-bold text-[#D4AF37] mb-2" : "hidden"}>بيانات الوحدة ورقم اللوحة والاعتماد</summary>
      <div className="bg-[#07132a] border border-[#D4AF37]/40 rounded-2xl p-4 shadow-xl grid grid-cols-1 md:grid-cols-3 gap-5 items-start">
            <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-[#243556] pb-2">
              <span className="text-xs font-mono font-bold text-[#D4AF37]">
                المرحلة {String(state.currentStepIndex + 1).padStart(2, "0")} • {currentStepCode}
              </span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                currentStepState.status === "approved"
                  ? "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
                  : currentStepState.status === "generated"
                  ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                  : "bg-gray-700/40 text-gray-400 border border-gray-600"
              }`}>
                {currentStepState.status === "approved" ? "✓ معتمد للتنفيذ" : currentStepState.status === "generated" ? "⚡ تم التوليد" : "قيد الإعداد"}
              </span>
            </div>

            <div>
              <h2 className="text-sm font-black text-white">{currentStepDef?.titleAr}</h2>
              <p className="text-[10px] text-gray-400 font-mono">{currentStepDef?.titleEn}</p>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed bg-[#020B1C] p-3 rounded-xl border border-[#243556]">
              {currentStepDef?.description}
            </p>

            <div className="space-y-1.5 pt-2">
              <label className="block text-[11px] font-bold text-[#D4AF37]">📁 مخطط المسقط المعماري (Base Floor Plan):</label>
              <div className="flex items-center gap-2">
                <label className="flex-1 h-9 px-3 rounded-xl bg-[#020B1C] border border-[#243556] text-gray-300 hover:border-[#D4AF37] text-xs flex items-center justify-center gap-2 cursor-pointer transition">
                  <Upload size={14} className="text-[#D4AF37]" />
                  <span>{state.project.floorPlanImage ? "تغيير ملف المخطط" : "رفع صورة المسقط 2D"}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleProjectImageUpload("floorPlanImage")}
                    className="hidden"
                  />
                </label>
                {state.project.floorPlanImage && (
                  <button
                    type="button"
                    onClick={handleAnalyzeFloorplan}
                    disabled={analyzingPlan}
                    className="h-9 px-3 rounded-xl bg-[#D4AF37] text-black font-black text-xs hover:bg-[#c29e30] transition flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    {analyzingPlan ? <RefreshCw size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    تحليل بالذكاء الاصطناعي
                  </button>
                )}
              </div>
            </div>

                {/* تنبيه تلقائي لاختلاف المساحة عن أبعاد المسقط */}
                {(hasAreaMismatch || areaMismatchNote) && (
                  <div className="rounded-xl bg-amber-500/15 border border-amber-500/50 p-2.5 text-[11px] text-amber-200 flex items-start gap-2">
                    <AlertTriangle size={16} className="text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-0.5 leading-relaxed">
                      <span className="font-bold text-amber-300 block">تنبيه: اختلاف بين المساحة المعلنة وأبعاد المسقط!</span>
                      {analyzedAreaNum && analyzedAreaNum > 0 && (
                        <span className="block">
                          المعلنة: <strong>{declaredAreaNum || "-"} م²</strong> • المستخرجة من المسقط:{" "}
                          <strong>{analyzedAreaNum} م²</strong> (فرق: {Math.round(areaDiff * 10) / 10} م²)
                        </span>
                      )}
                      {areaMismatchNote && <span className="block text-[10px] text-amber-100/90">{areaMismatchNote}</span>}
                    </div>
                  </div>
                )}

                {!hasAreaMismatch && !areaMismatchNote && analyzedAreaNum && analyzedAreaNum > 0 && (
                  <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 px-2.5 py-2 text-[10px] text-emerald-300 flex items-center gap-2">
                    <CheckCircle2 size={14} className="shrink-0" />
                    <span>
                      المساحة المستخرجة من المسقط (~{analyzedAreaNum} م²) متوافقة مع المساحة المعلنة ({declaredAreaNum} م²).
                    </span>
                  </div>
                )}

            </div>

            <div className="space-y-3">
              <div className="space-y-3 pt-2 border-t border-[#243556]/80">
                {/* 2. المساحة الإجمالية المعلنة ومكونات الوحدة */}
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-[#D4AF37] mb-1">
                      📐 المساحة الإجمالية المعلنة (م²):
                    </label>
                    <input
                      type="text"
                      value={state.project.unitArea}
                      onChange={(e) => updateProjectField("unitArea", e.target.value)}
                      placeholder="مثال: 150"
                      className="w-full h-9 bg-[#020B1C] border border-[#243556] rounded-xl px-3 text-xs text-gray-100 outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-[#D4AF37] mb-1">
                      🏠 مكونات الوحدة:
                    </label>
                    <input
                      type="text"
                      value={state.project.unitComponents || ""}
                      onChange={(e) => updateProjectField("unitComponents", e.target.value)}
                      placeholder="مثال: ريسبشن، 3 غرف نوم، مطبخ، 2 حمام، تراس"
                      className="w-full h-9 bg-[#020B1C] border border-[#243556] rounded-xl px-3 text-xs text-gray-100 outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                {/* 3. حقول بيانات الخرطوشة (Title Block) */}
                <div className="space-y-1.5 pt-1">
                  <span className="block text-[11px] font-bold text-[#D4AF37]">🏷️ بيانات الوحدة:</span>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-0.5">Project</label>
                      <input
                        type="text"
                        value={state.project.titleBlockProject || ""}
                        onChange={(e) => updateProjectField("titleBlockProject", e.target.value)}
                        placeholder="اسم المشروع"
                        className="w-full h-9 bg-[#020B1C] border border-[#243556] rounded-xl px-2.5 text-xs text-gray-100 outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-0.5">Block</label>
                      <input
                        type="text"
                        value={state.project.titleBlockBlock || ""}
                        onChange={(e) => updateProjectField("titleBlockBlock", e.target.value)}
                        placeholder="مثال: B-04"
                        className="w-full h-9 bg-[#020B1C] border border-[#243556] rounded-xl px-2.5 text-xs text-gray-100 outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-0.5">Model</label>
                      <input
                        type="text"
                        value={state.project.titleBlockModel || ""}
                        onChange={(e) => updateProjectField("titleBlockModel", e.target.value)}
                        placeholder="مثال: Type A"
                        className="w-full h-9 bg-[#020B1C] border border-[#243556] rounded-xl px-2.5 text-xs text-gray-100 outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-gray-400 mb-0.5">Owner</label>
                      <input
                        type="text"
                        value={state.project.titleBlockOwner || ""}
                        onChange={(e) => updateProjectField("titleBlockOwner", e.target.value)}
                        placeholder="اسم المالك"
                        className="w-full h-9 bg-[#020B1C] border border-[#243556] rounded-xl px-2.5 text-xs text-gray-100 outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>
                </div>
              </div>

            </div>

            <div className="space-y-3">
            {!isManual && (
            <div className="space-y-1.5 pt-2">
              <label className="block text-[11px] font-bold text-[#D4AF37]">✍️ ملاحظات خاصة لهذه اللوحة:</label>
              <textarea
                value={notesByStep[currentStepCode] || ""}
                onChange={(e) => setNotesByStep((prev) => ({ ...prev, [currentStepCode]: e.target.value }))}
                placeholder="أدخل أي متطلبات أو مقاسات خاصة يعتمدها المكتب الفني..."
                className="w-full h-20 bg-[#020B1C] border border-[#243556] rounded-xl p-2.5 text-xs text-gray-200 outline-none focus:border-[#D4AF37]"
              />
            </div>
            )}

            <label className="block text-[11px] text-[#D4AF37]">رقم اللوحة
              <input
                dir="ltr"
                value={numbers[currentStepCode] ?? SHEET_NUMBERS[currentStepCode] ?? currentStepCode}
                onChange={(e) => setNumbers((prev) => ({ ...prev, [currentStepCode]: e.target.value }))}
                className="w-full bg-[#020B1C] border border-[#243556] rounded-lg p-2 text-xs text-[#D4AF37] outline-none"
              />
            </label>

            <div className="pt-2 flex flex-col gap-2">
              {!isManual && (
              <button
                type="button"
                onClick={handleGenerateDrawing}
                disabled={generatingDrawing}
                className="w-full h-11 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#f3e3b3] text-[#020B1C] font-black text-xs shadow-lg hover:scale-[1.02] active:scale-[0.98] transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {generatingDrawing ? (
                  <>
                    <RefreshCw size={16} className="animate-spin" /> جاري توليد اللوحة وتنسيق جداول الحصر...
                  </>
                ) : (
                  <>
                    <Sparkles size={16} /> توليد اللوحة والبيانات الهندسية (AI)
                  </>
                )}
              </button>
              )}

              {currentStepState.status === "generated" && (
                <button
                  type="button"
                  onClick={handleApproveStep}
                  className="w-full h-10 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs shadow-lg transition flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 size={16} /> اعتماد اللوحة رسمياً للتنفيذ
                </button>
              )}
            </div>

          <div className="bg-[#07132a] border border-[#243556] rounded-2xl p-4 shadow-xl space-y-2">
            <h3 className="text-xs font-bold text-[#D4AF37] flex items-center gap-1.5">
              <FileText size={14} /> الجداول الفنية المطلوبة في هذه اللوحة:
            </h3>
            <ul className="space-y-1.5">
              {currentStepDef?.tablesSummary.map((t, i) => (
                <li key={i} className="text-[11px] text-gray-300 flex items-center gap-2 bg-[#020B1C] px-3 py-2 rounded-xl border border-[#243556]/60">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4AF37]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
            </div>
      </div>
      </details>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-3 space-y-4 lg:max-h-[90vh] lg:overflow-y-auto">
          {!isDecor && !isFurniture && state.project.floorPlanImage && (
            <div className="bg-[#07132a] border border-[#243556] rounded-2xl p-4 space-y-2">
              <button
                type="button"
                disabled={metersPerWidth === null}
                onClick={() => setTool(tool === "dim" ? null : "dim")}
                className={`w-full rounded-xl border-2 px-3 py-2 text-xs text-[#D4AF37] cursor-pointer disabled:opacity-40 ${tool === "dim" ? "border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.35)]" : "border-[#243556]"}`}
              >
                {tool === "dim" ? "انقر بداية ونهاية البعد (Esc للخروج)" : metersPerWidth === null ? "خط أبعاد (اضبط المقياس أولاً)" : "+ خط أبعاد"}
              </button>
              {(currentStepState.elements || []).filter((e) => e.type === "dimension").map((e) => (
                <div key={e.id} onMouseEnter={() => setHighlightId(e.id)} onMouseLeave={() => setHighlightId(null)} className="flex items-center justify-between text-[11px] text-[#D4AF37] bg-[#020B1C] rounded-lg px-2 py-1">
                  <span dir="ltr">{e.text}</span>
                  <button type="button" title="حذف البعد" className="text-red-400 text-sm cursor-pointer" onClick={() => { setHighlightId(null); setSheet(currentStepCode, (list) => list.filter((x) => x.id !== e.id)); }}>×</button>
                </div>
              ))}
            </div>
          )}

          {isDecor && (
            <DecorPanel
              units={mepItems}
              selected={unitId}
              setSelected={setUnitId}
              onAdd={(type) => {
                const id = `dc-${Date.now()}`;
                setSheet("GD-ELV-01", (list) => [...list, {
                  id, type: "label", kind: "dc_unit", points: [{ x: 0, y: 0 }, { x: 0, y: 0 }], size: DECOR_TYPES[type]?.width || "4.00", room: "",
                  tag: nextTag(list, "D"), data: {
                    type, height: type === "tv" ? "280" : "285", thickness: "1.8",
                    ...(DECOR_TYPES[type] ? { parts: JSON.stringify(DECOR_TYPES[type].preset(Math.round(Number(DECOR_TYPES[type].width) * 100), Number(DECOR_TYPES[type].height))) } : {})
                  }
                }]);
                setUnitId(id);
              }}
              onData={setUnitData}
              onDelete={(id) => setSheet("GD-ELV-01", (list) => list.filter((e) => e.id !== id))}
            />
          )}

          {isMep && !isDecor && (
            <MepPanel
              code={currentStepCode}
              items={mepItems.filter((e) => e.type !== "dimension")}
              form={mepForm}
              setForm={setMepForm}
              materials={mepData}
              setMaterials={setMepData}
              tool={tool}
              setTool={setTool}
              hasScale={metersPerWidth !== null}
              notes={mepNotes}
              setNotes={(value) => setNotesByStep((prev) => ({ ...prev, [currentStepCode]: value }))}
              onRotate={(id) => planSize && setSheet(currentStepCode, (list) => list.map((e) => (e.id === id ? rotateElement(e, planSize) : e)))}
              onImport={currentStepCode === "GD-HVC-01" ? () => setSheet("GD-HVC-01", (list) => {
                const next = [...list];
                for (const unit of devices.filter((e) => e.kind === "ac_unit")) {
                  const id = `hvc-${unit.id}`;
                  if (next.some((e) => e.id === id)) continue;
                  next.push({ ...unit, id, kind: "ac_in", tag: nextTag(next, "AC"), data: { type: "Split High-Wall", capacity: unit.spec || "[REV]", model: "[REV]" } });
                }
                return next;
              }) : undefined}
              onDelete={(id) => {
                setTool(null);
                setHighlightId(null);
                setSheet(currentStepCode, (list) => list.filter((e) => e.id !== id));
              }}
              onHover={setHighlightId}
            />
          )}

          {isPlumbing && (
            <PlumbingPanel
              items={piping.filter((e) => e.type !== "dimension")}
              form={plumb}
              setForm={setPlumb}
              materials={materials}
              setMaterials={setMaterials}
              rooms={furSheet.filter((e) => e.kind === "room").map((e) => e.name || "")}
              tool={tool}
              setTool={setTool}
              hasScale={metersPerWidth !== null}
              baseApproved={state.steps["GD-FUR-01"]?.status === "approved"}
              notes={plumbNotes}
              setNotes={(value) => setNotesByStep((prev) => ({ ...prev, "GD-PLM-01": value }))}
              onDelete={(id) => {
                setTool(null);
                setHighlightId(null);
                setSheet("GD-PLM-01", (list) => list.filter((e) => e.id !== id));
              }}
              onHover={setHighlightId}
            />
          )}

          {isElectrical && (
            <ElectricalPanel
              items={wiring.filter((e) => e.type !== "dimension")}
              form={elec}
              setForm={setElec}
              circuits={circuits}
              setCircuits={setCircuits}
              rotation={rotation}
              setRotation={setRotation}
              tool={tool}
              setTool={setTool}
              hasScale={metersPerWidth !== null}
              baseApproved={state.steps["GD-FUR-01"]?.status === "approved" && state.steps["GD-EQP-01"]?.status === "approved"}
              notes={elecNotes}
              setNotes={(value) => setNotesByStep((prev) => ({ ...prev, "GD-ELC-01": value }))}
              onDelete={(id) => {
                setTool(null);
                setHighlightId(null);
                setSheet("GD-ELC-01", (list) => list.filter((e) => e.id !== id));
              }}
              onHover={setHighlightId}
            />
          )}

          {isEquipment && (
            <EquipmentPanel
              items={devices.filter((e) => e.type !== "dimension")}
              form={equipment}
              setForm={setEquipment}
              rooms={furSheet.filter((e) => e.kind === "room").map((e) => e.name || "")}
              rotation={rotation}
              setRotation={setRotation}
              tool={tool}
              setTool={setTool}
              hasScale={metersPerWidth !== null}
              baseApproved={state.steps["GD-FUR-01"]?.status === "approved"}
              notes={notesByStep["GD-EQP-01"] || ""}
              setNotes={(value) => setNotesByStep((prev) => ({ ...prev, "GD-EQP-01": value }))}
              onRotate={(id) => planSize && setSheet("GD-EQP-01", (list) => list.map((e) => (e.id === id ? rotateElement(e, planSize) : e)))}
              onDelete={(id) => {
                setTool(null);
                setHighlightId(null);
                setSheet("GD-EQP-01", (list) => list.filter((e) => e.id !== id));
              }}
              onHover={setHighlightId}
            />
          )}

          {isFurniture && (
            <FurniturePanel
              pieces={pieces}
              preset={preset}
              setPreset={(index) => {
                setPreset(index);
                if (index < 0) return setTool(null); // عنصر خارج القائمة
                setCustomName("");
                setDims({ w: String(FURNITURE_PRESETS[index].w), d: String(FURNITURE_PRESETS[index].d) });
                setTool(metersPerWidth ? "place" : null);
              }}
              dims={dims}
              setDims={setDims}
              rotation={rotation}
              setRotation={setRotation}
              tool={tool}
              setTool={setTool}
              hasScale={metersPerWidth !== null}
              planMeters={metersPerWidth}
              customName={customName}
              setCustomName={setCustomName}
              baseApproved={state.steps["GD-ARC-00"]?.status === "approved"}
              onRotate={(id) => planSize && setPieces((list) => list.map((e) => (e.id === id ? rotateElement(e, planSize) : e)))}
              onDelete={(id) => {
                setTool(null);
                setHighlightId(null);
                setPieces((list) => list.filter((e) => e.id !== id));
              }}
              onHover={setHighlightId}
            />
          )}

          {isFurniture && (
            <AnnotationPanel
              form={noteForm}
              setForm={setNoteForm}
              tool={tool}
              setTool={setTool}
              hasScale={metersPerWidth !== null}
              items={furSheet.filter((e) => e.type !== "furniture")}
              onDelete={(id) => {
                setHighlightId(null);
                setPieces((list) => list.filter((e) => e.id !== id));
              }}
              onHover={setHighlightId}
              onRotate={(id) => setPieces((list) => list.map((e) => (e.id === id ? { ...e, rotation: e.rotation ? 0 : 90 } : e)))}
            />
          )}

          {currentStepCode === "GD-ARC-00" && (
            <ArcPanel
              items={items}
              setItems={setItems}
              tool={tool}
              setTool={setTool}
              drawn={(item) => Boolean(elementOf(item))}
              onErase={eraseItem}
              hasScale={metersPerPx !== null}
              height={wallHeight}
              setHeight={setWallHeight}
              issues={arcIssues}
              thickness={thickness}
              setThickness={setThickness}
            />
          )}

          {Boolean(currentStepState.warnings?.length) && (
            <div className="bg-amber-500/10 border border-amber-500/40 rounded-2xl p-4 text-[11px] text-amber-200 space-y-1">
              <span className="font-bold block">نقاط تحتاج مراجعة:</span>
              {currentStepState.warnings!.map((w, i) => <p key={i}>• {w}</p>)}
            </div>
          )}

          {!isManual && Boolean(currentStepState.elements?.length) && (
            <div className="bg-[#07132a] border border-[#243556] rounded-2xl p-4 shadow-xl space-y-2">
              <h3 className="text-xs font-bold text-[#D4AF37]">العناصر المرسومة (احذف الخاطئ قبل الاعتماد):</h3>
              <ul className="space-y-1 max-h-56 overflow-y-auto">
                {currentStepState.elements!.map((el) => (
                  <li
                    key={el.id}
                    onMouseEnter={() => setHighlightId(el.id)}
                    onMouseLeave={() => setHighlightId(null)}
                    onClick={() => setHighlightId(el.id)}
                    className="flex items-center justify-between gap-2 text-[11px] text-gray-300 bg-[#020B1C] px-3 py-1.5 rounded-lg border border-[#243556]/60"
                  >
                    <span className="truncate">{KIND_LABELS[el.kind] || (el.type === "dimension" ? "بُعد" : "تسمية")}{el.text ? ` - ${el.text}` : ""}</span>
                    <button type="button" title="حذف العنصر" onClick={() => removeElement(el.id)} className="text-red-400 cursor-pointer">
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="lg:col-span-9 space-y-4">
          <ShopDrawingA3Frame
            drawingCode={currentStepCode}
            drawingTitleAr={currentStepDef?.titleAr || ""}
            drawingTitleEn={currentStepDef?.titleEn || ""}
            projectName={state.project.projectName}
            clientName={state.project.clientName}
            unitCode={state.project.unitCode}
            unitArea={state.project.unitArea}
            unitComponents={state.project.unitComponents}
            titleBlockProject={state.project.titleBlockProject}
            titleBlockBlock={state.project.titleBlockBlock}
            titleBlockModel={state.project.titleBlockModel}
            titleBlockOwner={state.project.titleBlockOwner}
            revision={String(currentStepState.revision).padStart(2, "0")}
            imageSrc={state.project.floorPlanImage}
            notes={currentStepDef?.description}
            tables={sheetTables()}
            onDeleteRow={deleteRow}
            drawing={tool === "dim" ? { type: "dimension", kind: "dimension" } : drawTool}
            onDraw={handleDraw}
            onSize={setPlanSize}
            elements={(currentStepState.elements || []).map((e) => (e.type === "wall" ? { ...e, thickness } : e))}
            underlay={underlay.map((e) => (e.type === "wall" ? { ...e, thickness } : e))}
            metersPerWidth={metersPerWidth}
            sheetNumber={numbers[currentStepCode]}
            onDriveSave={selectedProjectId ? saveToDrive : undefined}
            activeUnit={isDecor ? mepItems.find((e) => e.id === unitId) || mepItems[mepItems.length - 1] : undefined}
            onUnitData={setUnitData}
            dimActive={tool === "dim"}
            onDimTool={isDecor ? undefined : () => (metersPerWidth === null ? alert("اضبط المقياس أولاً (ركنين لغرفة).") : setTool(tool === "dim" ? null : "dim"))}
            extraPages={isDecor ? decorPages() : elevationPages(walls).map((svg) => ({
              svg, heading: "WALL ELEVATIONS", tables: sheetTables().filter((t) => t.title === "جدول الارتفاعات"),
              notes: ["الواجهات منظورة من داخل الفراغ، والمقاسات تراجع بالموقع قبل التركيب."]
            }))}
            exportNotes={isMep ? mepNotes.split("\n").filter((l) => l.trim()) : isPlumbing ? plumbNotes.split("\n").filter((l) => l.trim()) : isElectrical ? elecNotes.split("\n").filter((l) => l.trim()) : isEquipment ? (notesByStep["GD-EQP-01"] || "").split("\n").filter((l) => l.trim()) : []}
            highlightId={highlightId}
            approved={currentStepState.status === "approved"}
          />
        </div>
      </div>
    </div>
      </section>
    </main>
  );
}
