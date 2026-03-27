"use client";

interface SabujiLogoProps {
  size?: number;
  id?: string;
  className?: string;
  withHalo?: boolean;
}

export function SabujiLogo({
  size = 34,
  id = "logo",
  className = "",
  withHalo = true,
}: SabujiLogoProps) {
  const sg = `sg-${id}`;
  const dt = `dt-${id}`;
  const db = `db-${id}`;
  const hl = `hl-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="35 15 135 145"
      xmlns="http://www.w3.org/2000/svg"
      className={`drop-shadow-[0_0_6px_rgba(55,189,248,0.35)] ${className}`}
      aria-label="Sabuji logo"
      role="img"
    >
      <defs>
        <linearGradient
          id={sg}
          gradientUnits="userSpaceOnUse"
          x1="62"
          y1="148"
          x2="114"
          y2="32"
        >
          <stop offset="0%" stopColor="#1240AB" />
          <stop offset="55%" stopColor="#2768E6" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={dt} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2768E6" />
        </linearGradient>
        <linearGradient id={db} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1240AB" />
          <stop offset="100%" stopColor="#0A2F8A" />
        </linearGradient>
        {withHalo && (
          <filter id={hl}>
            <feGaussianBlur stdDeviation="8" />
          </filter>
        )}
      </defs>

      {withHalo && (
        <ellipse
          cx="100"
          cy="90"
          rx="62"
          ry="62"
          fill="#1240AB"
          opacity="0.12"
          filter={`url(#${hl})`}
        />
      )}

      <path
        d="M 62,148 C 130,148 150,110 122,92 C 100,78 54,84 56,56 C 58,32 80,26 114,32"
        fill="none"
        stroke={`url(#${sg})`}
        strokeWidth="13"
        strokeLinecap="round"
      />

      <circle cx="114" cy="32" r="8.5" fill={`url(#${dt})`} />
      <circle cx="114" cy="32" r="3.2" fill="#ffffff" />

      <circle cx="62" cy="148" r="8.5" fill={`url(#${db})`} />
      <circle cx="62" cy="148" r="3.2" fill="#ffffff" />
    </svg>
  );
}

export function SabujiLogoDeco({
  size = 420,
  id = "deco",
}: {
  size?: number;
  id?: string;
}) {
  const sg = `dsg-${id}`;
  const dt = `ddt-${id}`;
  const db = `ddb-${id}`;
  const hl = `dhl-${id}`;

  return (
    <svg
      width={size}
      height={size}
      viewBox="35 15 135 145"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="animate-float"
      style={{
        filter: "drop-shadow(0 0 40px rgba(55,189,248,0.25))",
      }}
    >
      <defs>
        <linearGradient
          id={sg}
          gradientUnits="userSpaceOnUse"
          x1="62"
          y1="148"
          x2="114"
          y2="32"
        >
          <stop offset="0%" stopColor="#1240AB" />
          <stop offset="55%" stopColor="#2768E6" />
          <stop offset="100%" stopColor="#38BDF8" />
        </linearGradient>
        <linearGradient id={dt} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#38BDF8" />
          <stop offset="100%" stopColor="#2768E6" />
        </linearGradient>
        <linearGradient id={db} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1240AB" />
          <stop offset="100%" stopColor="#0A2F8A" />
        </linearGradient>
        <filter id={hl} x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
      </defs>

      <ellipse
        cx="100"
        cy="90"
        rx="70"
        ry="70"
        fill="#1240AB"
        opacity="0.5"
        filter={`url(#${hl})`}
      />

      <path
        d="M 62,148 C 130,148 150,110 122,92 C 100,78 54,84 56,56 C 58,32 80,26 114,32"
        fill="none"
        stroke={`url(#${sg})`}
        strokeWidth="11"
        strokeLinecap="round"
      />

      <circle cx="114" cy="32" r="8" fill={`url(#${dt})`} />
      <circle cx="114" cy="32" r="3" fill="white" />
      <circle cx="62" cy="148" r="8" fill={`url(#${db})`} />
      <circle cx="62" cy="148" r="3" fill="white" />
    </svg>
  );
}
