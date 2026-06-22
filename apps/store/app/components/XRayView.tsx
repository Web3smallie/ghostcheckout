"use client";

import { useState, useEffect } from "react";

interface Props {
  status: "idle" | "loading" | "processing" | "success" | "failed";
  sessionId?: string;
  txHash?: string;
  receiptId?: string;
  product?: any;
}

const STEPS = [
  { label: "Create checkout session", time: "0ms" },
  { label: "Generate zkLogin nonce", time: "120ms" },
  { label: "Google OAuth verification", time: "340ms" },
  { label: "Build PTB transaction", time: "410ms" },
  { label: "Split coin for payment", time: "450ms" },
  { label: "Transfer to merchant", time: "480ms" },
  { label: "Mint receipt object on Sui", time: "510ms" },
  { label: "Emit PaymentSettled event", time: "520ms" },
  { label: "Webhook fired to merchant", time: "600ms" },
];

export default function XRayView({ status, sessionId, txHash, receiptId, product }: Props) {
  const [replayStep, setReplayStep] = useState(-1);
  const [replaying, setReplaying] = useState(false);

  const startReplay = () => {
    setReplayStep(-1);
    setReplaying(true);
  };

  useEffect(() => {
    if (status === "idle") {
      setReplayStep(-1);
      setReplaying(false);
    }
  }, [status]);

  useEffect(() => {
    if (!replaying) return;

    if (replayStep < STEPS.length - 1) {
      const timer = setTimeout(() => {
        setReplayStep(prev => prev + 1);
      }, 600);
      return () => clearTimeout(timer);
    } else {
      setReplaying(false);
    }
  }, [replaying, replayStep]);

  const getStepIcon = (index: number) => {
    if (index <= replayStep) return "✅";
    if (index === replayStep + 1 && replaying) return "⚡";
    return "⬜";
  };

  return (
    <div className="bg-gray-950 border border-gray-700 rounded-2xl p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <span className="text-green-400 text-xs font-mono">{">"}</span>
          <span className="text-green-400 text-sm font-mono font-bold">PTB X-RAY VIEW</span>
          {replaying && (
            <span className="text-xs bg-yellow-900 text-yellow-400 px-2 py-0.5 rounded-full animate-pulse">REPLAYING</span>
          )}
          {!replaying && replayStep === STEPS.length - 1 && (
            <span className="text-xs bg-green-900 text-green-400 px-2 py-0.5 rounded-full">COMPLETE</span>
          )}
        </div>
        {status === "success" && !replaying && (
          <button
            onClick={startReplay}
            className="text-xs bg-purple-700 hover:bg-purple-600 text-white px-3 py-1 rounded-lg transition-colors"
          >
            {replayStep === STEPS.length - 1 ? "↺ Replay Again" : "▶ Replay Transaction"}
          </button>
        )}
      </div>

      {/* Steps */}
      <div className="space-y-2 mb-6">
        {STEPS.map((step, i) => (
          <div key={i} className={`flex items-center gap-3 p-2 rounded-lg transition-all duration-300 ${
            i < replayStep ? "bg-green-900/20" :
            i === replayStep ? "bg-yellow-900/30 border border-yellow-700" :
            "opacity-30"
          }`}>
            <span className="text-sm">{getStepIcon(i)}</span>
            <span className={`text-xs font-mono flex-1 ${
              i <= replayStep ? "text-green-400" :
              i === replayStep + 1 && replaying ? "text-yellow-400" :
              "text-gray-500"
            }`}>{step.label}</span>
            <span className="text-xs text-gray-600 font-mono">{step.time}</span>
          </div>
        ))}
      </div>

      {/* Transaction Details */}
      {txHash && replayStep === STEPS.length - 1 && (
        <div className="border-t border-gray-700 pt-4 space-y-2">
          <p className="text-xs text-gray-500 font-mono">// transaction output</p>
          <div>
            <p className="text-xs text-gray-500">tx_digest</p>
            <p className="text-xs font-mono text-green-400 truncate">{txHash}</p>
          </div>
          {receiptId && (
            <div>
              <p className="text-xs text-gray-500">receipt_object_id</p>
              <p className="text-xs font-mono text-blue-400 truncate">{receiptId}</p>
            </div>
          )}
          {sessionId && (
            <div>
              <p className="text-xs text-gray-500">session_id</p>
              <p className="text-xs font-mono text-purple-400 truncate">{sessionId}</p>
            </div>
          )}
        </div>
      )}

      {status === "idle" && (
        <div className="text-center py-4">
          <p className="text-xs text-gray-600 font-mono">// click Buy to see the magic happen</p>
        </div>
      )}

      {status === "success" && replayStep === -1 && !replaying && (
        <div className="text-center py-4">
          <p className="text-xs text-gray-400 font-mono">// transaction complete — click Replay to see the journey</p>
        </div>
      )}
    </div>
  );
}