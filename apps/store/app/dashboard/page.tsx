"use client";

import { useState, useEffect } from "react";

const BACKEND_URL = "http://localhost:3001";

export default function MerchantDashboard() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [webhooks, setWebhooks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"transactions" | "webhooks">("transactions");

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    try {
      const [txRes, webhookRes] = await Promise.all([
        fetch(`${BACKEND_URL}/api/transactions`),
        fetch(`${BACKEND_URL}/api/webhooks`),
      ]);
      const txData = await txRes.json();
      const webhookData = await webhookRes.json();
      setTransactions(txData);
      setWebhooks(webhookData);
    } catch (err) {
      console.error("Failed to fetch data:", err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-gray-950 text-white">
      {/* Header */}
      <header className="border-b border-gray-800 px-6 py-4">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">👻</span>
            <span className="text-xl font-bold">GhostCheckout</span>
            <span className="text-xs bg-green-600 px-2 py-0.5 rounded-full">Merchant Dashboard</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs text-gray-400">Live</span>
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-sm">Total Transactions</p>
            <p className="text-3xl font-bold text-purple-400">{transactions.length}</p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-sm">Paid</p>
            <p className="text-3xl font-bold text-green-400">
              {transactions.filter(t => t.status === "paid").length}
            </p>
          </div>
          <div className="bg-gray-900 border border-gray-800 rounded-xl p-4">
            <p className="text-gray-400 text-sm">Webhooks Fired</p>
            <p className="text-3xl font-bold text-blue-400">{webhooks.length}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-4 mb-6">
          <button
            onClick={() => setActiveTab("transactions")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              activeTab === "transactions"
                ? "bg-purple-600 text-white"
                : "bg-gray-800 text-gray-400"
            }`}
          >
            Transactions
          </button>
          <button
            onClick={() => setActiveTab("webhooks")}
            className={`px-4 py-2 rounded-lg text-sm font-semibold ${
              activeTab === "webhooks"
                ? "bg-purple-600 text-white"
                : "bg-gray-800 text-gray-400"
            }`}
          >
            Webhooks
          </button>
        </div>

        {/* Transactions Tab */}
        {activeTab === "transactions" && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-800">
              <h2 className="font-bold">Recent Transactions</h2>
            </div>
            {loading ? (
              <div className="p-6 text-center text-gray-400">Loading...</div>
            ) : transactions.length === 0 ? (
              <div className="p-6 text-center text-gray-400">No transactions yet</div>
            ) : (
              <div className="divide-y divide-gray-800">
                {transactions.map((tx, i) => (
                  <div key={i} className="px-6 py-4 flex items-center justify-between">
                    <div>
                      <p className="font-mono text-sm text-gray-300">{tx.checkoutSessionId}</p>
                      <p className="text-xs text-gray-500 mt-1">{tx.productId} · {tx.merchantId}</p>
                      {tx.txDigest && (
                        <a
                          href={`https://suiscan.xyz/testnet/tx/${tx.txDigest}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs text-blue-400 hover:underline mt-1 block"
                        >
                          {tx.txDigest.substring(0, 20)}...
                        </a>
                      )}
                    </div>
                    <div className="text-right">
                      <span className={`text-xs px-2 py-1 rounded-full ${
                        tx.status === "paid"
                          ? "bg-green-900 text-green-400"
                          : tx.status === "refunded"
                          ? "bg-red-900 text-red-400"
                          : "bg-yellow-900 text-yellow-400"
                      }`}>
                        {tx.status}
                      </span>
                      <p className="text-sm font-bold text-purple-400 mt-1">{tx.price} {tx.currency}</p>
                      <p className="text-xs text-gray-500">{new Date(tx.createdAt).toLocaleTimeString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Webhooks Tab */}
        {activeTab === "webhooks" && (
          <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-800">
              <h2 className="font-bold">Webhook Log</h2>
            </div>
            {webhooks.length === 0 ? (
              <div className="p-6 text-center text-gray-400">No webhooks fired yet</div>
            ) : (
              <div className="divide-y divide-gray-800">
                {webhooks.map((wh, i) => (
                  <div key={i} className="px-6 py-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs bg-green-900 text-green-400 px-2 py-1 rounded-full">
                        POST · paid
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(wh.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <pre className="text-xs text-gray-400 bg-gray-800 p-3 rounded-lg overflow-x-auto">
                      {JSON.stringify(wh, null, 2)}
                    </pre>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}