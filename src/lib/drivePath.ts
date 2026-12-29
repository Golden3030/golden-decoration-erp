// معرف ملف Drive داخل مسار صور التصميم: design/<project>/<kind>-gd-<hex>.<ext>
// يحافظ على شكل المسار القديم فتظل كل التحققات الحالية صالحة
export const encodeDriveId = (id: string) => `gd-${Array.from(id, (c) => c.charCodeAt(0).toString(16).padStart(2, "0")).join("")}`;

export function driveIdFromPath(path: string): string | null {
  const hex = path.match(/-gd-((?:[0-9a-f]{2})+)\.[a-z]+$/)?.[1];
  return hex ? String.fromCharCode(...hex.match(/../g)!.map((h) => parseInt(h, 16))) : null;
}
