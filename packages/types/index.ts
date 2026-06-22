// Shared types for GhostCheckout

export interface CheckoutSession {
  checkoutSessionId: string;
  productId: string;
  price: number;
  currency: "USDC" | "SUI" | "ANY";
  merchantId: string;
  status: "pending" | "paid" | "failed" | "refunded";
  transactionIntent?: string;
  createdAt: number;
}

export interface Receipt {
  order_id: string;
  product_id: string;
  buyer_address: string;
  merchant_id: string;
  amount: number;
  currency: string;
  timestamp: number;
  payment_status: "paid" | "refunded";
  transaction_digest: string;
  metadata?: Record<string, any>;
}

export interface WebhookPayload {
  order_id: string;
  status: "paid" | "failed" | "refunded";
  tx_hash: string;
  receipt_id: string;
  product_id: string;
  buyer_address: string;
  timestamp: number;
}

export interface Product {
  id: string;
  name: string;
  description: string;
  price: number;
  currency: "USDC" | "SUI";
  image?: string;
  merchantId: string;
}