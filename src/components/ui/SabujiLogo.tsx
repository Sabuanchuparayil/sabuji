"use client";

interface SabujiLogoProps {
  size?: number;
  id?: string;
  className?: string;
  withHalo?: boolean;
}

export function SabujiLogo({
  size = 34,
  className = "",
}: SabujiLogoProps) {
  return (
    <img
      src="/sabuji-icon.png"
      alt="Sabuji"
      width={size}
      height={size}
      className={`object-contain shrink-0 [filter:drop-shadow(0_1px_2px_rgba(18,64,171,0.12))] ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function SabujiLogoDeco({
  size = 420,
}: {
  size?: number;
  id?: string;
}) {
  return (
    <img
      src="/sabuji-icon.png"
      alt=""
      aria-hidden
      width={size}
      height={size}
      className="animate-float object-contain"
      style={{
        width: size,
        height: size,
        filter: "drop-shadow(0 0 40px rgba(55,189,248,0.25))",
      }}
    />
  );
}
