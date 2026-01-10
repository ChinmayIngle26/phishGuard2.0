import { NextResponse } from "next/server";
import { listAvailableGeminiModels } from "@/lib/ai/listGeminiModels";

export async function GET() {
  try {
    const result = await listAvailableGeminiModels();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Error listing Gemini models:", error);
    return NextResponse.json({ error: String(error) }, { status: 500 });
  }
}
