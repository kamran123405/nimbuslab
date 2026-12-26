import { NextResponse } from "next/server";
import { connection } from "next/server";

export async function GET() {
  await connection();
  return NextResponse.json({
    roll_no: process.env.ROLL_NO || "UNSET",
    problem: 1,
    commit: process.env.VERCEL_GIT_COMMIT_SHA || process.env.COMMIT_SHA || "local",
  });
}
