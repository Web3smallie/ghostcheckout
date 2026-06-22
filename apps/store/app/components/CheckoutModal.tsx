"use client";

import { useState } from "react";
import { useEnokiFlow } from "@mysten/enoki/react";

interface Props {
  product: {
    id: string;
    name: string;
    price: number;
    currency: string;
    emoji: string;
  };
  onSuccess: (data: any) => void;
  onClose: () => void;
  onStatusChange: (status: "idle" | "loading" | "processing" | "success" | "failed") => void;
}

export default function CheckoutModal({ product, onSuccess, onClose, onStatusChange }: Props) {
  const [status, setStatus] = useState<"idle" | "loading" | "processing">("idle");
  const [error, setError] = useState<string | null>(null);
  const enokiFlow = useEnokiFlow();

  const handleBuyClick = async () => {
    try {
      setStatus("loading");
      onStatusChange("loading");

      localStorage.setItem("gc_product", JSON.stringify(product));

      const loginUrl = await enokiFlow.createAuthorizationURL({
        provider: "google",
        clientId: process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID!,
        redirectUrl: "http://localhost:3000/callback",
        network: "testnet",
     });

      window.location.href = loginUrl;

    } catch (err: any) {
      setError(err.message);
      setStatus("idle");
      onStatusChange("failed");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 w-full max-w-md">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <span className="text-xl">👻</span>
            <span className="font-bold text-lg">GhostCheckout</span>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-white text-xl">✕</button>
        </div>

        <div className="bg-gray-800 rounded-xl p-4 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">You are paying for</p>
              <p className="font-bold text-lg">{product.emoji} {product.name}</p>
            </div>
            <div className="text-right">
              <p className="text-gray-400 text-sm">Amount</p>
              <p className="font-bold text-xl text-purple-400">{product.price} {product.currency}</p>
            </div>
          </div>
        </div>

        {status === "idle" && (
          <button
            onClick={handleBuyClick}
            className="w-full bg-white text-gray-900 font-semibold py-3 px-6 rounded-xl flex items-center justify-center gap-3 hover:bg-gray-100 transition-colors"
          >
            <span className="text-xl font-bold text-blue-500">G</span>
            Sign in with Google
          </button>
        )}

        {status === "loading" && (
          <div className="text-center py-4">
            <div className="text-2xl mb-2">⏳</div>
            <p className="text-gray-400">Preparing secure checkout...</p>
          </div>
        )}

        {error && (
          <p className="text-red-400 text-sm text-center mt-4">{error}</p>
        )}

        <p className="text-center text-xs text-gray-500 mt-6">
          🔒 Secured by Sui blockchain · No wallet needed
        </p>
      </div>
    </div>
  );
}