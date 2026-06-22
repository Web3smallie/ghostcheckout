"use client";

import { useState } from "react";
import CheckoutModal from "./components/CheckoutModal";
import SuccessScreen from "./components/SuccessScreen";
import XRayView from "./components/XRayView";

const products = [
  {
    id: "shirt_01",
    name: "Ghost T-Shirt",
    description: "Premium cotton tee",
    price: 0.01,
    currency: "SUI",
    emoji: "👕",
  },
  {
    id: "sneakers_01",
    name: "Ghost Sneakers",
    description: "Limited edition kicks",
    price: 0.02,
    currency: "SUI",
    emoji: "👟",
  },
  {
    id: "headphones_01",
    name: "Ghost Headphones",
    description: "Noise cancelling",
    price: 0.03,
    currency: "SUI",
    emoji: "🎧",
  },
];

export default function Home() {
  const [selectedProduct, setSelectedProduct] = useState<any>(null);
  const [showCheckout, setShowCheckout] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [txData, setTxData] = useState<any>(null);
  const [xrayStatus, setXrayStatus] = useState<"idle" | "loading" | "processing" | "success" | "failed">("idle");

  const handleBuy = (product: any) => {
    setSelectedProduct(product);
    setShowCheckout(true);
    setXrayStatus("idle");
    setTxData(null);
  };

  const handleSuccess = (data: any) => {
    setTxData(data);
    setShowCheckout(false);
    setShowSuccess(true);
    setXrayStatus("success");
  };

  const handleClose = () => {
    setShowCheckout(false);
    setSelectedProduct(null);
    setXrayStatus("idle");
  };

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">👻</span>
            <span className="text-xl font-bold">GhostCheckout</span>
            <span className="text-xs bg-purple-600 px-2 py-0.5 rounded-full">Demo Store</span>
          </div>
          <span className="text-sm text-gray-400">Powered by Sui</span>
        </div>
      </header>

      {/* Hero */}
      <div className="max-w-6xl mx-auto px-6 py-12 text-center">
        <h1 className="text-4xl font-bold mb-4">Shop with one click</h1>
        <p className="text-gray-400 text-lg">No wallets. No seed phrases. Just Google login and you're done.</p>
      </div>

      {/* Products */}
      <div className="max-w-6xl mx-auto px-6 pb-12">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {products.map((product) => (
            <div
              key={product.id}
              className="bg-gray-900 border border-gray-800 rounded-2xl p-6 flex flex-col items-center gap-4"
            >
              <div className="text-6xl">{product.emoji}</div>
              <div className="text-center">
                <h2 className="text-xl font-bold">{product.name}</h2>
                <p className="text-gray-400 text-sm mt-1">{product.description}</p>
              </div>
              <div className="text-2xl font-bold text-purple-400">
                {product.price} {product.currency}
              </div>
              <button
                onClick={() => handleBuy(product)}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-6 rounded-xl transition-colors"
              >
                Buy with GhostCheckout
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* X-Ray Section */}
      <div className="max-w-6xl mx-auto px-6 pb-12">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-green-400">Developer X-Ray</h2>
          <p className="text-gray-500 text-sm">Live view of what happens under the hood when you click Buy</p>
        </div>
        <XRayView
          status={xrayStatus}
          sessionId={txData?.sessionId}
          txHash={txData?.txHash}
          receiptId={txData?.receiptId}
          product={selectedProduct}
        />
      </div>

      {/* Checkout Modal */}
      {showCheckout && selectedProduct && (
        <CheckoutModal
          product={selectedProduct}
          onSuccess={handleSuccess}
          onClose={handleClose}
          onStatusChange={setXrayStatus}
        />
      )}

      {/* Success Screen */}
      {showSuccess && txData && (
        <SuccessScreen
          txData={txData}
          product={selectedProduct}
         onClose={() => {
            setShowSuccess(false);
          }} 
        />
      )}
    </main>
  );
}