import React from "react";
import { cn } from "../../lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "outline" | "ghost";
  size?: "default" | "sm" | "lg";
}

export function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center rounded-xl border-2 border-black font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 disabled:pointer-events-none disabled:opacity-50 cursor-pointer shadow-[3px_3px_0_0_rgba(0,0,0,0.95)] active:translate-x-[2px] active:translate-y-[2px] active:shadow-none",
        variant === "default" && "bg-[var(--blue)] text-white hover:brightness-95",
        variant === "outline" && "bg-white hover:bg-yellow-50",
        variant === "ghost" && "border-transparent shadow-none hover:bg-gray-100",
        size === "default" && "h-10 px-4 py-2 text-sm",
        size === "sm" && "h-8 px-3 text-xs",
        size === "lg" && "h-12 px-6 text-base",
        className
      )}
      {...props}
    />
  );
}
