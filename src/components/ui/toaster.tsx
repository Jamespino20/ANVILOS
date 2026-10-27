"use client";

import { Toaster } from "@/components/ui/sonner";

export function ToasterComponent({ ...props }: React.ComponentProps<typeof Toaster>) {
  return <Toaster {...props} />
}
