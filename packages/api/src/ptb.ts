import { Transaction } from "@mysten/sui/transactions";
import { SuiGrpcClient } from "@mysten/sui/grpc";
import { decodeSuiPrivateKey } from "@mysten/sui/cryptography";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";
import dotenv from "dotenv";
dotenv.config({ path: "./src/.env" });

const PACKAGE_ID = process.env.PACKAGE_ID!;
const suiClient = new SuiGrpcClient({ baseUrl: "https://fullnode.testnet.sui.io:443", network: "testnet" });

export async function buildPaymentPTB({
  sessionId,
  productId,
  merchantId,
  amount,
  merchantAddress,
  senderAddress, // Passed from zkLogin identification
}: {
  sessionId: string;
  productId: string;
  merchantId: string;
  amount: number;
  merchantAddress: string;
  senderAddress: string; 
}) {
  try {
    const tx = new Transaction();

    // Convert amount to MIST
    const amountInMist = BigInt(Math.floor(amount * 1_000_000_000)); // Standard SUI has 9 decimals

    // Split coin for payment from gas object
    const [paymentCoin] = tx.splitCoins(tx.gas, [amountInMist]);

    const clockObjectId = "0x6";

    // Call your process_purchase smart contract function
    tx.moveCall({
      target: `${PACKAGE_ID}::receipt::process_purchase`,
      typeArguments: ["0x2::sui::SUI"],
      arguments: [
        paymentCoin,
        tx.pure.address(merchantAddress),
        tx.pure.vector("u8", Array.from(new TextEncoder().encode(sessionId))),
        tx.pure.vector("u8", Array.from(new TextEncoder().encode(productId))),
        tx.pure.vector("u8", Array.from(new TextEncoder().encode(merchantId))),
        tx.pure.u64(amountInMist),
        tx.object(clockObjectId),
      ],
    });

    // Set the zkLogin address as the transaction sender
    tx.setSender(senderAddress);

    // Build the raw transaction bytes without signing or executing
    const txBytes = await tx.build({ client: suiClient });
    
    // Convert to safely transferable Base64 string
    const txBytesBase64 = Buffer.from(txBytes).toString("base64");

    return {
      success: true,
      txBytesBase64,
      suiAddress: senderAddress,
