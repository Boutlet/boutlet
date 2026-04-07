import { cn } from '~/lib/utils';
// 위에 작성한 CSS 파일을 import 하세요. 예: import './bookmark.css';

interface Props extends React.SVGProps<SVGSVGElement> {
  isFilled: boolean;
  className?: string;
}

export default function FillBookmark({ isFilled, className, ...props }: Props) {
  return (
    <svg
      viewBox="0 0 20 20"
      stroke="currentColor"
      strokeWidth="1.3"
      fill="none"
      aria-hidden="true"
      height="1em"
      width="1em"
      xmlns="http://www.w3.org/2000/svg"
      className={cn('bookmark-icon-svg', isFilled && 'is-filled', className)}
      {...props}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        fillRule="evenodd"
        clipRule="evenodd"
        d="M10 2c-1.716 0-3.408.106-5.07.31C3.806 2.45 3 3.414 3 4.517V17.25a.75.75 0 0 0 1.075.676L10 15.082l5.925 2.844A.75.75 0 0 0 17 17.25V4.517c0-1.103-.806-2.068-1.93-2.207A41.403 41.403 0 0 0 10 2Z"
      />
    </svg>
  );
}
