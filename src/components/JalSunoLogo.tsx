export function JalSunoLogo({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="40" height="40" rx="12" fill="#1D4ED8" />
      <path
        d="M20 7.5C20 7.5 11.5 17.2 11.5 23.2C11.5 27.9 15.3 31.7 20 31.7C24.7 31.7 28.5 27.9 28.5 23.2C28.5 17.2 20 7.5 20 7.5Z"
        fill="#FFFFFF"
      />
      <path
        d="M16.6 22.8C17.4 24.4 18.6 25.3 20 25.3C21.4 25.3 22.6 24.4 23.4 22.8"
        stroke="#7C3AED"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M14.7 20.8C15.2 21.8 15.8 22.6 16.5 23.1"
        stroke="#2563EB"
        strokeWidth="1.8"
        strokeLinecap="round"
        opacity="0.7"
      />
      <circle cx="20" cy="20.4" r="1.6" fill="#2563EB" />
    </svg>
  );
}
