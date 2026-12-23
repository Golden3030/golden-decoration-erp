// تعريفات وهياكل بيانات اللوحات التنفيذية لشركة Golden Decoration

import type { CadElement } from "@/lib/cadTypes";

export interface ShopDrawingProject {
  projectName: string;
  clientName: string;
  unitCode: string;
  unitArea: string; // المساحة الإجمالية المعلنة (م²)
  unitComponents?: string; // مكونات الوحدة (غرف، ريسبشن، مطبخ، حمامات...)
  unitLocation: string;
  // بيانات الخرطوشة (Title Block)
  titleBlockProject?: string; // Project
  titleBlockBlock?: string;   // Block
  titleBlockModel?: string;   // Model
  titleBlockOwner?: string;   // Owner
  floorPlanImage: string | null;
  referenceLayoutImage?: string | null; // نموذج لوحة مرجعية (أسلوب الإخراج فقط)
  furnitureReferenceImage?: string | null; // صورة مرجعية لقطع الأثاث (GD-FUR-01)
  analyzedAreaTotal?: number | null; // إجمالي المساحة المحسوبة من تحليل المسقط
  analyzedSummary?: string; // نص ملخص تحليل المسقط
  createdAt: string;
}

export interface FurnitureRoomItem {
  id: string;
  roomName: string;
  roomArea: string;
  items: {
    name: string;
    count: number;
    dimensions: string; // مثلاً 200×180 سم
    notes?: string;
  }[];
}

export interface FurnitureApprovalState {
  status: "idle" | "suggested" | "modified" | "approved";
  suggestedText: string;
  rooms: FurnitureRoomItem[];
  approvedAt: string | null;
  doorsCount?: number;
  windowsCount?: number;
}

export interface EquipmentState {
  tvs: { id: string; room: string; sizeInch: number; heightCm: number; wallNote: string }[];
  acs: { id: string; room: string; capacityHp: string; type: "split" | "concealed" | "cassette"; locationNote: string }[];
  heaters: { id: string; location: string; type: "instant" | "storage" | "gas"; specNote: string }[];
  ceilingNotes: string;
}

export interface ShopDrawingStepState {
  code: string;
  titleAr: string;
  titleEn: string;
  category: "architectural" | "mep" | "finishing";
  status: "not_started" | "in_progress" | "generated" | "approved";
  userPrompt: string;
  notes: string;
  resultImage: string | null;
  generatedAt: string | null;
  approvedAt: string | null;
  revision: number;
  elements?: CadElement[];
  warnings?: string[];
  // جداول وبيانات فنية مساندة
  tables?: {
    title: string;
    headers: string[];
    rows: (string | number)[][];
  }[];
}

export interface ShopDrawingsState {
  project: ShopDrawingProject;
  currentStepIndex: number; // 0 to 9
  furnitureApproval: FurnitureApprovalState;
  equipment: EquipmentState;
  steps: Record<string, ShopDrawingStepState>;
}
