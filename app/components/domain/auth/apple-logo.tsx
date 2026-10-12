/** Unmodified Apple logo artwork from Apple's Sign in with Apple button API. */
export function AppleLogo({ className = 'size-6' }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden ${className}`}
    >
      {/* Compensate for the artwork's padding to match Google's visible icon size. */}
      <img
        src="/apple-signin-logo-white.png"
        alt=""
        width={24}
        height={24}
        className="h-full w-full translate-y-[2.5px] scale-[1.75] dark:hidden"
      />
      <img
        src="/apple-signin-logo-black.png"
        alt=""
        width={24}
        height={24}
        className="hidden h-full w-full translate-y-[2.5px] scale-[1.75] dark:block"
      />
    </span>
  );
}
