"use client";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbProps {
  items: BreadcrumbItem[];
}

export function Breadcrumb({ items }: BreadcrumbProps) {
  return (
    <nav
      className="flex flex-wrap items-center gap-1 px-3 py-1.5 text-xs text-muted-foreground"
      aria-label="Breadcrumb"
    >
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <>
              {item.href ? (
                <a
                  key={index}
                  href={item.href}
                  className={cn(
                    "rounded-md px-2 py-1 text-xs transition-colors hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  {item.label}
                </a>
              ) : (
                <span
                  key={index}
                  className="rounded-md px-2 py-1 text-xs text-muted-foreground"
                >
                  {item.label}
                </span>
              )}
              {!isLast && (
                <ChevronRight
                  key={`${index}-sep`}
                  className="h-3 w-3 text-muted-foreground shrink-0"
                />
              )}
            </>
          );
        })}
      </ol>
    </nav>
  );
}
