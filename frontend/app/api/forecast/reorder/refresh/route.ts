import { NextResponse } from "next/server";
import { getReorderSuggestions } from "../../../_mockData";

export const dynamic = "force-dynamic";

export async function POST() {
  return NextResponse.json({ inserted: getReorderSuggestions().length });
}
