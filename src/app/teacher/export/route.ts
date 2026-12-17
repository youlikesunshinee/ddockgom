import { requireTeacher } from "@/lib/auth";
import { buildExport } from "@/lib/excel";
import { todayKST } from "@/lib/learning";

// 기록 엑셀 내려받기 (교사만)
export async function GET() {
  await requireTeacher();
  const buf = await buildExport();
  const name = encodeURIComponent(`똑똑아침말 기록 ${todayKST()}.xlsx`);
  return new Response(new Uint8Array(buf), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="ddockgom.xlsx"; filename*=UTF-8''${name}`,
      "cache-control": "no-store",
    },
  });
}
