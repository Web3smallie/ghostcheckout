import { NextRequest, NextResponse } from "next/server";
import { EnokiClient } from "@mysten/enoki";

const enokiClient = new EnokiClient({
  apiKey: process.env.ENOKI_SECRET_KEY!,
});

export async function POST(req: NextRequest) {
  try {
    console.log("API Key value:", process.env.ENOKI_SECRET_KEY);
    
    const { transactionBlockKindBytes, jwt } = await req.json();

    if (!transactionBlockKindBytes || !jwt) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const sponsored = await enokiClient.createSponsoredTransaction({
      network: "testnet",
      transactionKindBytes: transactionBlockKindBytes,
      jwt,
    });

    return NextResponse.json({ bytes: sponsored.bytes, digest: sponsored.digest });
  } catch (error: any) {
    console.error("Sponsor error:", error);
    return NextResponse.json({ error: "Sponsorship failed: " + error.message }, { status: 400 });
  }
}