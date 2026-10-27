"use client";

import * as React from "react";
import { toast, Toaster } from "sonner";

export { Toaster, toast };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useToast() {
  return {
    toast,
  };
}
