"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";
import ImageViewer from "@/components/projects/ImageViewer";

const GROUPS: [string, string][] = [["drawing", "اللوحة التنفيذية المعتمدة"], ["3d", "تصميم 3D"], ["before", "قبل التنفيذ"], ["during", "أثناء التنفيذ"], ["after", "بعد التنفيذ"]];

// دخول العميل المحفوظ في التبويب. في معاينة الموظف مفيش
const credentials = () => {
  if (new URLSearchParams(window.location.search).get("project")) return null;
  try { return JSON.parse(sessionStorage.getItem("gd_client_access") || "null"); } catch { return null; }
};

export function Photo({ photo, projectId, title, onOpen }: { photo: any; projectId: string; title: string; onOpen: (src: string, title: string) => void }) {
  const [src, setSrc] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let url = "";
    let cancelled = false;
    const creds = credentials();
    if (!creds) { setSrc(photo.url); return; }
    fetch("/api/portal/photo", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...creds, projectId, photoId: photo.id }) })
      .then(async (r) => { if (!r.ok) throw new Error(); const blob = await r.blob(); if (!cancelled) { url = URL.createObjectURL(blob); setSrc(url); } })
      .catch(() => !cancelled && setFailed(true));
    return () => { cancelled = true; if (url) URL.revokeObjectURL(url); };
  }, [photo.id, projectId]);

  if (!src) return <div className="h-32 rounded-xl bg-[#020B1C] flex items-center justify-center text-[11px] text-gray-500">{failed ? "تعذر عرض الصورة" : "…"}</div>;
  return (
    <button type="button" onClick={() => onOpen(src, title)} className="cursor-zoom-in">
      <img src={src} alt={title} className="w-full h-32 object-cover rounded-xl" />
    </button>
  );
}

export function usePortalMedia(projectId: string) {
  const [media, setMedia] = useState<any>(null);
  const [failed, setFailed] = useState(false);
  const load = useCallback(async () => {
    const creds = credentials();
    const { data, error } = creds
      ? await supabase.rpc("client_portal_media", { p_mobile: creds.mobile, p_code: creds.code, p_project_id: projectId })
      : await supabase.rpc("client_portal_media_preview", { p_project_id: projectId });
    setFailed(!!error || !data);
    setMedia(data || null);
  }, [projectId]);
  useEffect(() => { load(); }, [load]);
  return { media, failed, load };
}

export default function ItemMedia({ projectId, phaseName }: { projectId: string; phaseName: string }) {
  const { media, failed, load } = usePortalMedia(projectId);
  const [viewer, setViewer] = useState<{ src: string; title: string } | null>(null);
  const [saving, setSaving] = useState(false);

  const photos: any[] = (media?.photos || []).filter((p: any) => p.phase === phaseName);
  const phase = (media?.phases || []).find((p: any) => p.name === phaseName);

  const approve = async () => {
    const creds = credentials();
    if (!creds || !window.confirm(`تأكيد استلامك لبند «${phaseName}»؟`)) return;
    setSaving(true);
    const { data, error } = await supabase.rpc("client_approve_phase", { p_mobile: creds.mobile, p_code: creds.code, p_project_id: projectId, p_phase_id: phase.id });
    setSaving(false);
    if (error || !data) return alert("تعذر تسجيل الاعتماد، حاول مرة أخرى.");
    load();
  };

  return (
    <div className="space-y-3 border-t border-[#1f2d4d] pt-3">
      {failed && <p className="text-center text-xs font-bold text-red-400">تعذر تحميل صور البند.</p>}
      {!failed && photos.length === 0 && <p className="text-center text-xs font-bold text-gray-500">تُعرض صور هذا البند فور توثيقها من الموقع.</p>}
      {GROUPS.map(([type, label]) => {
        const list = photos.filter((p) => p.type === type);
        return list.length === 0 ? null : (
          <div key={type} className="space-y-1">
            <p className="text-xs font-black text-[#D4AF37]">{label}</p>
            <div className="grid grid-cols-2 gap-2">
              {list.map((p) => <Photo key={p.id} photo={p} projectId={projectId} title={`${phaseName} · ${label}`} onOpen={(src, title) => setViewer({ src, title })} />)}
            </div>
          </div>
        );
      })}
      {phase?.done && (phase.clientApprovedAt ? (
        <p className="text-center text-xs font-black text-emerald-400">✔️ تم اعتمادك للبند</p>
      ) : credentials() && (
        <button type="button" onClick={approve} disabled={saving} className="w-full h-11 rounded-xl bg-[#047857] text-white text-sm font-black cursor-pointer disabled:opacity-50">
          أعتمد استلام البند
        </button>
      ))}
      {viewer && <ImageViewer src={viewer.src} title={viewer.title} onClose={() => setViewer(null)} />}
    </div>
  );
}
