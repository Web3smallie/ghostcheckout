"use client";

interface Props {
  txData: {
    sessionId: string;
    txHash: string;
    receiptId: string;
    product: any;
    userName?: string;
    userEmail?: string;
    userPicture?: string;
  };
  product: any;
  onClose: () => void;
}

export default function SuccessScreen({ txData, product, onClose }: Props) {
  const openExplorer = () => {
    window.open("https://suiscan.xyz/testnet/tx/" + txData.txHash, "_blank");
  };

 return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 w-full max-w-md">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">✅</div>
          <h2 className="text-2xl font-bold">Payment Successful!</h2>
          <p className="text-gray-400 mt-2">Your receipt has been minted on Sui</p>
        </div>

        {/* User Info */}
        {txData.userName && (
          <div className="bg-gray-800 rounded-xl p-3 mb-4 flex items-center gap-3">
            {txData.userPicture && (
              <img src={txData.userPicture} alt={txData.userName} className="w-8 h-8 rounded-full" referrerPolicy="no-referrer" />
            )}
            <div>
              <p className="text-sm font-semibold">{txData.userName}</p>
              <p className="text-xs text-gray-400">{txData.userEmail}</p>
            </div>
            <span className="ml-auto text-xs text-green-400">✓ Paid</span>
          </div>
        )} 

        <div className="bg-gray-800 rounded-xl p-4 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-400 text-sm">Product</p>
              <p className="font-bold">{product?.emoji} {product?.name}</p>
            </div>
            <div className="text-right">
              <p className="text-gray-400 text-sm">Amount</p>
              <p className="font-bold text-purple-400">{product?.price} {product?.currency}</p>
            </div>
          </div>
        </div>

        <div className="bg-gray-800 rounded-xl p-4 mb-6 space-y-3">
          <div>
            <p className="text-gray-400 text-xs">Transaction Hash</p>
            <p className="text-sm font-mono text-green-400 truncate">{txData.txHash}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">Receipt ID</p>
            <p className="text-sm font-mono text-blue-400 truncate">{txData.receiptId}</p>
          </div>
          <div>
            <p className="text-gray-400 text-xs">Session ID</p>
            <p className="text-sm font-mono text-gray-300 truncate">{txData.sessionId}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <button onClick={openExplorer} className="flex-1 bg-gray-700 hover:bg-gray-600 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-colors">
            View on Explorer
          </button>
          <button onClick={onClose} className="flex-1 bg-purple-600 hover:bg-purple-700 text-white font-semibold py-3 px-4 rounded-xl text-sm transition-colors">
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