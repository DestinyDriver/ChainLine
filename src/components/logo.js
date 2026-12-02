export function LogoMark({ className = "w-7 h-7" }) {
  return (
    <div className={`${className} rounded bg-primary text-white flex items-center justify-center shrink-0`}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M2 13L5.5 3H10.5L14 13" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M8 4V6.5M8 8.5V11M8 12.5V13.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </div>
  );
}
