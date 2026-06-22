import express from "express";
import { SuiClient, getFullnodeUrl } from "@mysten/sui/client";
import { genAddressSeed, getZkLoginSignature, decodeJwt, jwtToAddress } from "@mysten/sui/zklogin";
import { Transaction } from "@mysten/sui/transactions";
import { fromBase64 } from "@mysten/sui/utils";
import { parseSerializedSignature } from "@mysten/sui/cryptography";

const router = express.Router();

const suiClient = new SuiClient({ url: getFullnodeUrl("testnet") });

const PACKAGE_ID = process.env.PACKAGE_ID!;
const MERCHANT_WALLET = process.env.MERCHANT_WALLET!;
const USER_SALT = "0";
// Upload receipt to Walrus
const uploadToWalrus = async (receiptData: object): Promise<string> => {
  const blob = JSON.stringify(receiptData);
  const response = await fetch("https://publisher.walrus-testnet.walrus.space/v1/blobs?epochs=5", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: blob,
  });
  const result = await response.json() as any;
  const blobId = result.newlyCreated?.blobObject?.blobId || result.alreadyCertified?.blobId;
  if (!blobId) throw new Error("Walrus upload failed: " + JSON.stringify(result));
  return blobId;
};
const sessions: Record<string, any> = {};
const webhookLogs: any[] = [];

// Helper: get addressSeed and suiAddress from JWT
const getAddressFromJwt = (idToken: string) => {
  const decoded = decodeJwt(idToken) as any;
  const aud = Array.isArray(decoded.aud) ? decoded.aud[0] : decoded.aud;
  const addressSeed = genAddressSeed(BigInt(USER_SALT), "sub", decoded.sub, aud).toString();
  const suiAddress = jwtToAddress(idToken, USER_SALT);
  return { addressSeed, suiAddress };
};

// POST /api/create-checkout-session
router.post("/create-checkout-session", async (req, res) => {
  try {
    const { productId, price, merchantId, currency = "SUI" } = req.body;
    if (!productId || !price || !merchantId) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    const checkoutSessionId = `cs_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const session = {
      checkoutSessionId,
      productId,
      price,
      merchantId,
      currency,
      status: "pending",
      createdAt: Date.now(),
    };
    sessions[checkoutSessionId] = session;
    res.json({ checkoutSessionId, transactionIntent: "ptb_payload_ref", status: "pending", session });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/session/:id
router.get("/session/:id", (req, res) => {
  const session = sessions[req.params.id];
  if (!session) return res.status(404).json({ error: "Session not found" });
  res.json(session);
});

// POST /api/refund
router.post("/refund", async (req, res) => {
  try {
    const { checkoutSessionId } = req.body;
    const session = sessions[checkoutSessionId];
    if (!session) return res.status(404).json({ error: "Session not found" });
    session.status = "refunded";
    res.json({ success: true, message: "Refund initiated", session });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/zklogin/epoch
router.get("/zklogin/epoch", async (req, res) => {
  try {
    const { epoch } = await suiClient.getLatestSuiSystemState();
    res.json({ epoch });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// STEP 1: Get ZK proof from Mysten prover

router.post("/zklogin-proof", async (req, res) => {
  try {
    const { idToken, extendedEphemeralPublicKey, maxEpoch, randomness } = req.body;

    if (!idToken || !extendedEphemeralPublicKey || !maxEpoch || !randomness) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const proofRes = await fetch("https://api.enoki.mystenlabs.com/v1/zklogin/zkp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${process.env.ENOKI_SECRET_KEY}`,
        "zklogin-jwt": idToken,
      },
      body: JSON.stringify({
        network: "testnet",
        ephemeralPublicKey: extendedEphemeralPublicKey,
        maxEpoch: Number(maxEpoch),
        randomness,
      }),
    });

    const result = await proofRes.json() as any;
    console.log("Enoki ZKP response:", JSON.stringify(result, null, 2));

    if (!result.data?.proofPoints) {
      return res.status(400).json({ error: "ZK proof failed: " + JSON.stringify(result) });
    }

    res.json({ zkProof: result.data });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// STEP 2: Build transaction bytes
router.post("/build-tx", async (req, res) => {
  try {
    const { idToken, checkoutSessionId } = req.body;

    if (!idToken || !checkoutSessionId) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const session = sessions[checkoutSessionId];
    if (!session) return res.status(404).json({ error: "Session not found" });

    const { suiAddress } = getAddressFromJwt(idToken);
    console.log("Building tx for:", suiAddress);

    const balance = await suiClient.getBalance({ owner: suiAddress, coinType: "0x2::sui::SUI" });
    console.log("Balance:", balance.totalBalance);
    
    if (BigInt(balance.totalBalance) === 0n) {
      return res.status(400).json({
        error: "Insufficient balance",
        suiAddress,
        fundUrl: `https://faucet.sui.io/?address=${suiAddress}`,
      });
    }

    const tx = new Transaction();
    const amountInMist = BigInt(Math.floor(session.price * 1_000_000_000));
    const [paymentCoin] = tx.splitCoins(tx.gas, [amountInMist]);
    const encodeStr = (str: string) => Array.from(Buffer.from(str, "utf8"));

    tx.moveCall({
      target: `${PACKAGE_ID}::receipt::process_purchase`,
      typeArguments: ["0x2::sui::SUI"],
      arguments: [
        paymentCoin,
        tx.pure.address(MERCHANT_WALLET),
        tx.pure.vector("u8", encodeStr(checkoutSessionId)),
        tx.pure.vector("u8", encodeStr(session.productId)),
        tx.pure.vector("u8", encodeStr(session.merchantId)),
        tx.pure.u64(amountInMist),
        tx.object("0x6"),
      ],
    });

    tx.setSender(suiAddress);
    tx.setGasBudget(10_000_000);

    const txBytes = await tx.build({ client: suiClient });
    const txBytesBase64 = Buffer.from(txBytes).toString("base64");

    res.json({ txBytesBase64, suiAddress });
  } catch (error: any) {
    console.error("build-tx full error:", error);
    res.status(500).json({ error: error.message });
  }
});

// STEP 3: Execute transaction with zkLogin signature
router.post("/execute-tx", async (req, res) => {
  try {
    const { idToken, zkProof, maxEpoch, userSignature, txBytesBase64, checkoutSessionId } = req.body;

    if (!idToken || !zkProof || !maxEpoch || !userSignature || !txBytesBase64) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    const { addressSeed } = getAddressFromJwt(idToken);
    // Use addressSeed from Enoki proof if available
    const finalAddressSeed = zkProof.addressSeed || addressSeed;

    console.log("=== ZK SIGNATURE INPUT ===");
    console.log("addressSeed:", addressSeed);
    console.log("maxEpoch:", Number(maxEpoch));
    console.log("userSignature received:", userSignature);

    const parsed = parseSerializedSignature(userSignature);
    console.log("parsed signature scheme:", parsed.signatureScheme);
    console.log("parsed signature bytes length:", parsed.signature?.length);

    const zkSignature = getZkLoginSignature({
      inputs: {
        proofPoints: zkProof.proofPoints,
        issBase64Details: zkProof.issBase64Details,
        headerBase64: zkProof.headerBase64,
        addressSeed: finalAddressSeed,
     },
      maxEpoch: Number(maxEpoch),
      userSignature: parsed.signature!,
    });

    const txBytes = Uint8Array.from(Buffer.from(txBytesBase64, "base64"));

    console.log("zkSignature:", zkSignature);
    console.log("zkSignature type:", typeof zkSignature);
    console.log("txBytes length:", txBytes.length);
   const result = await suiClient.executeTransactionBlock({
      transactionBlock: txBytes,
      signature: zkSignature,
      options: { showEffects: true, showObjectChanges: true },
    });

    if (result.effects?.status?.status !== "success") {
      return res.status(400).json({ error: "Transaction failed: " + result.effects?.status?.error });
    }

    const digest = result.digest;


    if (checkoutSessionId && sessions[checkoutSessionId]) {
      sessions[checkoutSessionId].status = "paid";
      sessions[checkoutSessionId].txDigest = digest;
    }

    res.json({
      success: true,
      txDigest: digest,
      receiptId: "",
    });

  } catch (error: any) {
    console.error("execute-tx error:", error.message);
    res.status(500).json({ error: error.message });
  }
});

// Confirm payment after frontend execution
router.post("/confirm-payment", async (req, res) => {
  try {
    const { checkoutSessionId, txDigest } = req.body;
    if (checkoutSessionId && sessions[checkoutSessionId]) {
      const session = sessions[checkoutSessionId];
      session.status = "paid";
      session.txDigest = txDigest;

      // Upload receipt to Walrus
      try {
        const receiptData = {
          checkoutSessionId,
          txDigest,
          productId: session.productId,
          merchantId: session.merchantId,
          price: session.price,
          currency: session.currency,
          timestamp: new Date().toISOString(),
          network: "testnet",
        };
        const blobId = await uploadToWalrus(receiptData);
        sessions[checkoutSessionId].walrusBlobId = blobId;
        console.log("Receipt uploaded to Walrus:", blobId);
      } catch (err: any) {
        console.error("Walrus upload error:", err.message);
      }

      // Fire webhook
      fetch(process.env.WEBHOOK_URL!, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          event: "payment.confirmed",
          checkoutSessionId,
          txDigest,
          productId: session.productId,
          merchantId: session.merchantId,
          price: session.price,
          currency: session.currency,
          timestamp: new Date().toISOString(),
        }),
      }).then(() => {
        webhookLogs.push({
          event: "payment.confirmed",
          checkoutSessionId,
          txDigest,
          productId: session.productId,
          price: session.price,
          currency: session.currency,
          timestamp: new Date().toISOString(),
        });
      }).catch(err => console.error("Webhook error:", err));
    }
    res.json({ 
      success: true, 
      walrusBlobId: sessions[checkoutSessionId]?.walrusBlobId 
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/transactions
router.get("/transactions", (req, res) => {
  res.json(Object.values(sessions));
});

// GET /api/webhooks
router.get("/webhooks", (req, res) => {
  res.json(webhookLogs);
});
export default router;