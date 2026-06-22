import express from "express";
import { generateNonce, generateRandomness } from "@mysten/sui/zklogin";
import { SuiClient, getFullnodeUrl } from "@mysten/sui/client";
import { Ed25519Keypair } from "@mysten/sui/keypairs/ed25519";

const router = express.Router();
const suiClient = new SuiClient({ url: getFullnodeUrl("testnet") });

// Step 1: Generate zkLogin nonce
router.post("/nonce", async (req, res) => {
  try {
    const ephemeralKeypair = new Ed25519Keypair();
    const { epoch } = await suiClient.getLatestSuiSystemState();
    const maxEpoch = Number(epoch) + 2;
    const randomness = generateRandomness();
    const nonce = generateNonce(
      ephemeralKeypair.getPublicKey(),
      maxEpoch,
      randomness
    );

    res.json({
      nonce,
      maxEpoch,
      randomness: randomness.toString(),
      ephemeralPublicKey: ephemeralKeypair.getPublicKey().toBase64(),
      ephemeralPrivateKey: ephemeralKeypair.getSecretKey(),
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get current epoch
router.get("/epoch", async (req, res) => {
  try {
    const { epoch } = await suiClient.getLatestSuiSystemState();
    res.json({ epoch: Number(epoch) });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Step 2: Verify Google access token and get user info
router.post("/verify", async (req, res) => {
  try {
    const { jwt } = req.body;

    if (!jwt) {
      return res.status(400).json({ error: "Missing token" });
    }

    const userInfoRes = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: `Bearer ${jwt}` },
    });

    if (!userInfoRes.ok) {
      return res.status(400).json({ error: "Invalid Google token" });
    }

    const userInfo = await userInfoRes.json() as any;

    res.json({
      success: true,
      userIdentifier: userInfo.sub,
      email: userInfo.email,
      name: userInfo.name,
      picture: userInfo.picture,
    });

  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;