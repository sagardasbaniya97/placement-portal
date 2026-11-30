import { NextResponse } from "next/server";
import { requireHead } from "@/lib/headAuth";
import { jsonError } from "@/lib/api";
import { applicationsToCsv, getPlacementReport } from "@/lib/reports";

export async function GET(request: Request) {
  try {
    const auth = await requireHead();
    if ("error" in auth) return auth.error;

    const report = await getPlacementReport();
    const { searchParams } = new URL(request.url);

    if (searchParams.get("format") === "csv") {
      return new NextResponse(applicationsToCsv(report), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="placement-applications.csv"',
          "Cache-Control": "no-store",
        },
      });
    }

    const { applications: _applications, ...summary } = report;
    void _applications;
    return NextResponse.json(summary);
  } catch (error) {
    console.error(error);
    return jsonError("Could not build report", 500);
  }
}
