import { motion } from 'motion/react';

export function ChevronDownIcon({
  isOpen,
  className,
}: {
  isOpen: boolean;
  className: string;
}) {
  return (
    <motion.svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      animate={{ rotate: isOpen ? 180 : 0 }}
      style={{ willChange: 'transform' }}
      className={className}
    >
      <path d="m6 9 6 6 6-6" />
    </motion.svg>
  );
}
