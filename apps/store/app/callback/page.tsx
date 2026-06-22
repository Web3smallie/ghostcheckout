"use client";

import { useEffect, useState, useRef } from "react";
import { useEnokiFlow } from "@mysten/enoki/react";
import { Transaction } from "@mysten/sui/transactions";
import { SuiJsonRpcClient, getJsonRpcFullnodeUrl } from "@mysten/sui/jsonRpc";

const BACKEND_URL = "http://localhost:3001";
const PACKAGE_ID = process.env.NEXT_PUBLIC_PACKAGE_ID!;
const MERCHANT_WALLET = process.env.NEXT_PUBLIC_MERCHANT_WALLET!;

const suiClient = new SuiJsonRpcClient({ url: getJsonRpcFullnodeUrl("testnet") });

export default function CallbackPage() {
  const [status, setStatus] = useState("Processing your payment...");
  const [error, setError] = useState<string | null>(null);
  const [txData, setTxData] = useState<any>(null);
  const [userInfo, setUserInfo] = useState<{ name: string; email: string; picture: string } | null>(null);
  const processedRef = useRef(false);
  
  const enokiFlow = useEnokiFlow();

  useEffect(() => {
    if (processedRef.current) return;
    processedRef.current = true;

    const handleCallback = async () => {
      try {
        setStatus("Verifying Google login...");
        await enokiFlow.handleAuthCallback();
        const sessionCheck = await enokiFlow.getSession();
        console.log("Session after callback:", JSON.stringify(sessionCheck));
        setStatus("Google login verified ✓");
     // Decode JWT to get user info
try {
  const jwtPayload = JSON.parse(atob(sessionCheck?.jwt?.split(".")[1] || ""));
  setUserInfo({
    name: jwtPayload.name || "",
    email: jwtPayload.email || "",
    picture: jwtPayload.picture || "",
  });
} catch (e) {
  console.log("Could not decode user info");
}

        const product = JSON.parse(localStorage.getItem("gc_product") || "{}");
        if (!product.id) throw new Error("No product found. Please try again.");

        const sessionRes = await fetch(`${BACKEND_URL}/api/create-checkout-session`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            productId: product.id,
            price: product.price,
            merchantId: "m_123",
            currency: product.currency,
          }),
        });
        const checkoutSession = await sessionRes.json();

        setStatus("Building transaction...");
        const amountInMist = BigInt(Math.floor(product.price * 1_000_000_000));
        const encodeStr = (str: string) => Array.from(new TextEncoder().encode(str));

        const enokiSession = await enokiFlow.getSession();
        if (!enokiSession) throw new Error("No Enoki session found. Please try again.");
        const jwt = enokiSession.jwt;

        const addressRes = await fetch(`https://api.enoki.mystenlabs.com/v1/zklogin/addresses`, {
          headers: {
            "Authorization": `Bearer ${process.env.NEXT_PUBLIC_ENOKI_API_KEY}`,
            "zklogin-jwt": jwt,
          },
        });
        const addressData = await addressRes.json();
        console.log("Address response:", JSON.stringify(addressData));
        const userAddress = addressData.data?.addresses?.[0]?.address;
        if (!userAddress) throw new Error("Could not get user address from Enoki");

        // Check balance first
        const coins = await suiClient.getCoins({ owner: userAddress, coinType: "0x2::sui::SUI" });
        const balance = coins.data.reduce((sum: bigint, coin: any) => sum + BigInt(coin.balance), 0n);

        if (balance === 0n) {
          setFundingInfo({ address: userAddress });
          return;
        }

        const tx = new Transaction();
        tx.setSender(userAddress);
        const [paymentCoin] = tx.splitCoins(tx.object(coins.data[0].coinObjectId), [amountInMist]);

        tx.moveCall({
          target: `${PACKAGE_ID}::receipt::process_purchase`,
          typeArguments: ["0x2::sui::SUI"],
          arguments: [
            paymentCoin,
            tx.pure.address(MERCHANT_WALLET),
            tx.pure.vector("u8", encodeStr(checkoutSession.checkoutSessionId)),
            tx.pure.vector("u8", encodeStr(product.id)),
            tx.pure.vector("u8", encodeStr("m_123")),
            tx.pure.u64(amountInMist),
            tx.object("0x6"),
          ],
        });

        setStatus("Requesting gas sponsorship...");
        const transactionBlockKindBytes = await tx.build({
          client: suiClient,
          onlyTransactionKind: true,
        });
        const kindBytesBase64 = Buffer.from(transactionBlockKindBytes).toString("base64");

        console.log("kindBytesBase64:", kindBytesBase64?.length);
        console.log("jwt:", jwt ? "exists" : "missing");

        const sponsorRes = await fetch("/api/sponsor", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ transactionBlockKindBytes: kindBytesBase64, jwt }),
        });
        const sponsorData = await sponsorRes.json();
        if (!sponsorData.bytes) throw new Error("Sponsorship failed: " + JSON.stringify(sponsorData));

        setStatus("Signing transaction...");
        const keypair = await enokiFlow.getKeypair({ network: "testnet" });
        const { signature } = await keypair.signTransaction(
          Uint8Array.from(Buffer.from(sponsorData.bytes, "base64"))
        );

        setStatus("Executing payment on Sui...");
        console.log("digest:", sponsorData.digest);
        console.log("signature:", signature ? signature.substring(0, 20) + "..." : "missing");

        const executeRes = await fetch(`/api/sponsor/${sponsorData.digest}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ signature }),
        });
        const executeData = await executeRes.json();
        if (!executeData.digest) throw new Error("Transaction execution failed: " + JSON.stringify(executeData));

        const digest = executeData.digest;
        console.log("Transaction digest:", digest);

        const confirmRes = await fetch(`${BACKEND_URL}/api/confirm-payment`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            checkoutSessionId: checkoutSession.checkoutSessionId,
            txDigest: digest,
          }),
        });
        const confirmData = await confirmRes.json();
        const walrusBlobId = confirmData.walrusBlobId;
        console.log("Walrus Blob ID:", walrusBlobId);

        setStatus("Payment successful! ✓");
        localStorage.removeItem("gc_product");

        setTxData({
          txDigest: digest,
          receiptId: "",
          suiAddress: "Enoki zkLogin",
          product,
          walrusBlobId,
        });

      } catch (err: any) {
        console.error("Callback error:", err);
        setError(err.message);
      }
    };

    handleCallback();
  }, [enokiFlow]);

  if (error) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-4">
        <div className="bg-gray-900 border border-red-800 rounded-2xl p-8 w-full max-w-md text-center">
          <div className="text-4xl mb-4">❌</div>
          <h2 className="text-xl font-bold text-red-400 mb-2">Payment Failed</h2>
          <p className="text-gray-400 text-sm mb-6">{error}</p>
          <button
            onClick={() => window.location.href = "/"}
            className="bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-6 rounded-xl"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  if (txData) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 w-full max-w-md">
         <div className="text-center mb-6">
  <div className="text-6xl mb-4">✅</div>
  <h2 className="text-2xl font-bold">Payment Successful!</h2>
  <p className="text-gray-400 mt-2">Your receipt has been minted on Sui</p>
  {userInfo && (
    <div className="flex items-center justify-center gap-2 mt-3">
      {userInfo.picture && (
        <img src={userInfo.picture} alt={userInfo.name} className="w-8 h-8 rounded-full" referrerPolicy="no-referrer" />
      )}
      <div className="text-left">
        <p className="text-sm font-semibold">{userInfo.name}</p>
        <p className="text-xs text-gray-400">{userInfo.email}</p>
      </div>
    </div>
  )}
</div>

          <div className="bg-gray-800 rounded-xl p-4 mb-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-400 text-sm">Product</p>
                <p className="font-bold">{txData.product?.emoji} {txData.product?.name}</p>
              </div>
              <div className="text-right">
                <p className="text-gray-400 text-sm">Amount</p>
                <p className="font-bold text-purple-400">{txData.product?.price} {txData.product?.currency}</p>
              </div>
            </div>
          </div>

          <div className="bg-gray-800 rounded-xl p-4 mb-6 space-y-3">
            <div>
              <p className="text-gray-400 text-xs">Transaction Hash</p>
              <p className="text-sm font-mono text-green-400 truncate">{txData.txDigest}</p>
            </div>
            <div>
              <p className="text-gray-400 text-xs">Powered by</p>
              <p className="text-sm font-mono text-purple-400">Enoki zkLogin</p>
            </div>
            {txData.walrusBlobId && (
              <div>
                <p className="text-gray-400 text-xs">Receipt on Walrus</p>
                 <a
                  href={`https://aggregator.walrus-testnet.walrus.space/v1/blobs/${txData.walrusBlobId}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-mono text-green-400 truncate block hover:underline"
                >
                  {txData.walrusBlobId.substring(0, 20) + "..."}
                </a>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={() => window.open(`https://suiscan.xyz/testnet/tx/${txData.txDigest}`, "_blank")}
              className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 px-4 rounded-xl text-sm"
            >
              View on Explorer
            </button>
            <button
              onClick={() => window.location.href = "/"}
              className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-4 rounded-xl text-sm"
            >
              Continue Shopping
            </button>
          </div>

          <p className="text-center text-xs text-gray-500 mt-4">
            👻 Powered by GhostCheckout · Built on Sui
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 w-full max-w-md text-center">
        <div className="text-4xl mb-4">⚡</div>
        <h2 className="text-xl font-bold mb-2">Processing Payment</h2>
        <p className="text-gray-400 text-sm">{status}</p>
        <div className="mt-4 flex justify-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-400"></div>
        </div>
      </div>
    </div>
  );
}