
export function SecuAMLogo({ className = 'w-9 h-9' }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="SecuAM Logo"
    >
      <rect width="40" height="40" rx="10" fill="url(#secuamGrad)" />
      <path
        d="M20 7L30 11.5V19.5C30 25.8 25.7 31.1 20 33C14.3 31.1 10 25.8 10 19.5V11.5L20 7Z"
        stroke="white"
        strokeWidth="2.2"
        fill="rgba(255,255,255,0.12)"
      />
      <path
        d="M16 20L18.8 22.8L24.5 17"
        stroke="#60A5FA"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <defs>
        <linearGradient id="secuamGrad" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop stopColor="#0B1F3A" />
          <stop offset="1" stopColor="#2563EB" />
        </linearGradient>
      </defs>
    </svg>
  );
}
