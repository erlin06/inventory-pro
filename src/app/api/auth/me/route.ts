import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import {
  buildPublicUserDirectory,
  getDbEngineLabel,
  readDbState,
} from "@/lib/db";
import { handleApiError } from "@/lib/errors";

export async function GET() {
  try {
    const state = await readDbState();
    const user = await getSessionUser(state);
    const userDirectory = buildPublicUserDirectory(state);

    return NextResponse.json({
      authenticated: Boolean(user),
      user,
      business: state.business,
      showDefaultLoginHint: state.showDefaultLoginHint,
      dbEngine: getDbEngineLabel(),
      userDirectory,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
