"use client";

// يطبّق على أي جدول عليه class="app-table": يظهر 6 صفوف والباقي بالتمرير، وشريط أفقي بدل ما الصفحة توسع،
// وإطار وعنوان زي جدول المشاريع في الرئيسية
import { useEffect } from "react";

const ROWS = 6;

function fit(table: HTMLTableElement) {
  const box = table.parentElement;
  if (!box) return;
  if (!box.classList.contains("app-table-box")) box.classList.add("app-table-box");
  const rows = table.tBodies[0]?.rows;
  let height = "none";
  if (rows && rows.length > ROWS && table.offsetHeight > 0) {
    let h = (table.tHead?.offsetHeight ?? 0) + 14; // مكان الشريط الأفقي
    for (let i = 0; i < ROWS; i++) h += rows[i].offsetHeight;
    height = `${h}px`;
  }
  if (box.style.maxHeight !== height) box.style.maxHeight = height;

  // أقرب بطاقة حوالين الجدول (من غير مسافة داخلية) هي إطار الجدول
  let card = box.parentElement;
  for (let i = 0; card && i < 3 && !/\brounded/.test(card.className); i++) card = card.parentElement;
  if (card && /\brounded/.test(card.className) && /\bborder/.test(card.className) && getComputedStyle(card).paddingTop === "0px") {
    if (!card.classList.contains("app-table-card")) card.classList.add("app-table-card");
    const head = [...card.children].find((c) => !c.contains(table) && c.querySelector("h2,h3"));
    if (head && !head.classList.contains("app-table-head")) head.classList.add("app-table-head");
  }
}

export default function TableFit() {
  useEffect(() => {
    let frame = 0;
    const run = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => document.querySelectorAll<HTMLTableElement>("table.app-table").forEach(fit));
    };
    const observer = new MutationObserver(run);
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class", "hidden"] });
    window.addEventListener("resize", run);
    run();
    return () => { observer.disconnect(); window.removeEventListener("resize", run); cancelAnimationFrame(frame); };
  }, []);
  return null;
}
