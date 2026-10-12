/** Unmodified Apple logo artwork from Apple's Sign in with Apple button API. */
export function AppleLogo({ className = 'size-7' }: { className?: string }) {
  return (
    <span aria-hidden="true" className={className}>
      <img
        src="/apple-signin-logo-white.png"
        alt=""
        width={30}
        height={30}
        className="h-full w-full dark:hidden"
      />
      <img
        src="/apple-signin-logo-black.png"
        alt=""
        width={30}
        height={30}
        className="hidden h-full w-full dark:block"
      />
    </span>
  );
}
