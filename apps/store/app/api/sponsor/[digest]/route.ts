import { NextRequest, NextResponse } from "next/server";
import { EnokiClient } from "@mysten/enoki";

const enokiClient = new EnokiClient({
  apiKey: process.env.ENOKI_SECRET_KEY!,
});

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ digest: string }> }
) {
  try {
    const { signature } = await req.json();
    const { digest } = await params;

    if (!signature || !digest) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const result = await enokiClient.executeSponsoredTransaction({
      digest,
      signature,
    });

    return NextResponse.json({ digest: result.digest });
  } catch (error: any) {
    console.error("Execute error:", error);
    return NextResponse.json({ error: "Execution failed: " + error.message }, { status: 400 });
  }
}