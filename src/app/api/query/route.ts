import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { mockStore } from "@/lib/db/mockStore";
import {
  answerFromRows,
  describeFilter,
  parseQueryRules,
  parseQuerySarvam,
  runQuery,
  type QueryFilter,
} from "@/lib/query";

const Body = z.object({
  question: z.string().trim().min(1).max(500),
  language: z.enum(["en", "hi", "mr", "kn", "ta"]).default("en"),
});

/**
 * POST /api/query — ANM natural-language enquiry.
 * Sarvam (when LLM_PROVIDER=sarvam and a key is set) only converts the question to a filter;
 * the filter runs deterministically over stored visits. Falls back to the rule parser.
 */
export async function POST(req: NextRequest) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success)
    return NextResponse.json(
      { error: "question is required" },
      { status: 400 },
    );
  const { question } = parsed.data;

  const ctx = {
    patients: mockStore.beneficiaries.map((b) => b.full_name),
    villages: mockStore.villages.map((v) => v.name),
  };

  let filter: QueryFilter;
  let parser: "sarvam" | "rules" = "rules";
  let parserError: string | undefined;
  const key = process.env.SARVAM_API_KEY;
  if (
    (
      process.env.LLM_PROVIDER || (process.env.SARVAM_API_KEY ? "sarvam" : "")
    ).toLowerCase() === "sarvam" &&
    key
  ) {
    try {
      filter = await parseQuerySarvam(question, ctx, key);
      parser = "sarvam";
    } catch (err) {
      parserError = err instanceof Error ? err.message : "Sarvam parse failed";
      console.warn("[/api/query] Sarvam failed, using rules:", parserError);
      filter = parseQueryRules(question, ctx);
    }
  } else {
    filter = parseQueryRules(question, ctx);
  }

  const rows = runQuery(
    filter,
    mockStore.getEnrichedVisits(),
    mockStore.alerts,
  );
  console.info("[/api/query]", {
    parser,
    filter: describeFilter(filter),
    rows: rows.length,
  });

  return NextResponse.json({
    question,
    parser,
    parserError,
    filter,
    filterText: describeFilter(filter),
    answer: answerFromRows(filter, rows),
    rows: rows.slice(0, 50),
    total: rows.length,
  });
}
