import { NextRequest, NextResponse } from "next/server";
import { rateLimited } from "@/lib/auth/rateLimit";
import { z } from "zod";
import { getRepository, RepositoryError } from "@/lib/db/repository";
import { enrichVisits } from "@/lib/db/views";
import {
  answerFromRows,
  describeFilter,
  parseQueryRules,
  parseQuerySarvam,
  runQuery,
  type QueryFilter,
} from "@/lib/query";
import { translateAnswer } from "@/lib/query/translate";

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
  const limited = await rateLimited(req, "sarvam");
  if (limited) return limited;
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success)
    return NextResponse.json(
      { error: "question is required" },
      { status: 400 },
    );
  const { question, language } = parsed.data;

  try {
    const data = await getRepository().snapshot();
    const ctx = {
      patients: data.beneficiaries.map((b) => b.full_name),
      villages: data.villages.map((v) => v.name),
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
        parserError =
          err instanceof Error ? err.message : "Sarvam parse failed";
        console.warn("[/api/query] Sarvam failed, using rules:", parserError);
        filter = parseQueryRules(question, ctx);
      }
    } else {
      filter = parseQueryRules(question, ctx);
    }

    const rows = runQuery(filter, enrichVisits(data), data.alerts);
    const answerEn = answerFromRows(filter, rows);
    // Answer in the question's language when Sarvam is available; numbers are checked unchanged.
    const translated = key
      ? await translateAnswer(answerEn, language, key)
      : {
          text: answerEn,
          language: "en" as const,
          note:
            language === "en" ? undefined : "Translation needs SARVAM_API_KEY",
        };

    return NextResponse.json({
      question,
      parser,
      parserError,
      filter,
      filterText: describeFilter(filter),
      answer: translated.text,
      answerLanguage: translated.language,
      answerEnglish: answerEn,
      translationNote: translated.note,
      rows: rows.slice(0, 50),
      total: rows.length,
    });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof RepositoryError
            ? error.message
            : "Unable to query records",
      },
      { status: 503 },
    );
  }
}
