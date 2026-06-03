import { NextResponse } from "next/server";
import { getMovers } from "../../../_mockData";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(getMovers());
}
