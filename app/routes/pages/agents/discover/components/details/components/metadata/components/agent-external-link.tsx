import { RiExternalLinkLine } from 'react-icons/ri';

import { cn } from '~/lib/utils';

interface ExternalLinkProps {
  children: React.ReactNode;
  url?: string;
  className?: string;
}

export default function ExternalLink({ children, url, className }: ExternalLinkProps) {
  return (
    <a
      href={url || (children as string)}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        'items-center gap-1.5 wrap-break-word whitespace-normal text-brand underline-offset-3 hover:underline',
        className,
      )}
    >
      {children}
      <RiExternalLinkLine className="ml-1.5 inline size-3.5" />
    </a>
  );
}
