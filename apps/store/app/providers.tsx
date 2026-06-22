"use client";

import { EnokiFlowProvider } from "@mysten/enoki/react";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <EnokiFlowProvider apiKey={process.env.NEXT_PUBLIC_ENOKI_API_KEY!}>
      {children}
    </EnokiFlowProvider>
  );
}