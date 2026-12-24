interface RyoIconProps {
  size?: number;
  className?: string;
}

/** Traditional Japanese gold coin icon representing Ryo currency. */
export function RyoIcon({ size = 15, className = '' }: RyoIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
    >
      <circle cx="12" cy="12" r="10.2" fill="#f59e0b" stroke="#92400e" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="7.4" fill="#fbbf24" stroke="#d97706" strokeWidth="1" />
      <rect x="9.1" y="9.1" width="5.8" height="5.8" rx="1" fill="#fef3c7" stroke="#92400e" strokeWidth="1.3" />
    </svg>
  );
}
