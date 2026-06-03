import { NextRequest, NextResponse } from "next/server";
import { getSalesTimeseries } from "../../_mockData";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const days = Number(req.nextUrl.searchParams.get("days") ?? "90");
  return NextResponse.json(getSalesTimeseries(days));
}
