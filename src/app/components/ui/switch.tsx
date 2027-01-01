"use client";

import * as React from "react";
import * as SwitchPrimitive from "@radix-ui/react-switch";

import { cn } from "./utils";

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors outline-none cursor-pointer disabled:cursor-not-allowed disabled:opacity-50",
        "data-[state=unchecked]:bg-[#e5e5e5] data-[state=unchecked]:border-[#d4d4d4] dark:data-[state=unchecked]:bg-[#2c2c31] dark:data-[state=unchecked]:border-[#3f3f46]",
        "data-[state=checked]:bg-[#2563eb] data-[state=checked]:border-[#2563eb]",
        "focus-visible:ring-2 focus-visible:ring-[#2563eb]/40",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className={cn(
          "pointer-events-none block size-4 rounded-full bg-white shadow-sm ring-0 transition-transform",
          "data-[state=unchecked]:translate-x-[1px] data-[state=checked]:translate-x-[17px]",
        )}
      />
    </SwitchPrimitive.Root>
  );
}

export { Switch };
