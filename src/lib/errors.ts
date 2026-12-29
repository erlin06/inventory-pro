import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function handleApiError(err: unknown): NextResponse {
  // Let Next.js internal dynamic/prerender bailout errors propagate cleanly
  unstable_rethrow(err);
  if (
    err &&
    typeof err === "object" &&
    "digest" in err &&
    typeof (err as { digest?: unknown }).digest === "string"
  ) {
    const digest = (err as { digest: string }).digest;
    if (
      digest.includes("HANGING_PROMISE_REJECTION") ||
      digest.includes("DYNAMIC_SERVER_USAGE") ||
      digest.includes("NEXT_")
    ) {
      throw err;
    }
  }

  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message =
    err instanceof Error && err.message
      ? err.message
      : "Ndodhi një gabim i papritur në server.";
  console.error("[InventoryPro API Error]:", err);
  return NextResponse.json({ error: message }, { status: 500 });
}
