import { NextResponse } from "next/server";
import { getRepository } from "@/lib/db/repository";
import { fieldPatients } from "@/lib/db/demoSeed";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const repo = getRepository();
    return NextResponse.json({
      patients: fieldPatients(await repo.snapshot()),
      storage: repo.mode,
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to load households" },
      { status: 503 },
    );
  }
}
