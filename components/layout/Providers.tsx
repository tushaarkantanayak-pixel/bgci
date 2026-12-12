"use client";

import { SessionProvider } from "next-auth/react";
import GuestIdSync from "./GuestIdSync";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider
      refetchOnWindowFocus={false}
      refetchWhenOffline={false}
      refetchInterval={0}
    >
      <GuestIdSync />
      {children}
    </SessionProvider>
  );
}
