// /* eslint-disable jsx-a11y/no-static-element-interactions */
// /* eslint-disable jsx-a11y/click-events-have-key-events */
// import { XIcon } from 'lucide-react';

// import { Button } from '~/components/ui/button';
// import { Dialog, DialogContent } from '~/components/ui/dialog';
// import LazyImage from '~/components/ui/lazy-image';

// interface Props {
//   open: boolean;
//   onOpenChange: (open: boolean) => void;
//   src: string;
// }

// export default function FeedFullscreen({ open, onOpenChange, src }: Props) {
//   return (
//     <Dialog open={open} onOpenChange={onOpenChange}>
//       <DialogContent className="fixed top-0! left-0! max-h-screen max-w-[100vw] translate-0! border-none! bg-transparent! p-0! shadow-none! duration-75">
//         <div
//           role="button"
//           tabIndex={0}
//           onKeyDown={(e) => {
//             if (e.key === 'Escape') {
//               e.stopPropagation();
//               onOpenChange(false);
//             }
//           }}
//           className="fixed inset-0 z-200 flex h-dvh w-dvw items-center justify-center bg-black/90"
//           onClick={() => {
//             onOpenChange(false);
//           }}
//         >
//           <Button
//             className="absolute top-4 right-4 text-muted-foreground hover:bg-muted-foreground/60"
//             variant="ghost"
//             size="icon-lg"
//           >
//             <XIcon />
//             <span className="sr-only">Close</span>
//           </Button>
//           <div className="" onClick={(e) => e.stopPropagation()}>
//             <LazyImage
//               src={src}
//               alt="fullscreen"
//               className="aspect-auto h-auto max-w-full object-contain object-center select-none d:max-w-[90vw]"
//             />
//           </div>
//         </div>
//       </DialogContent>
//     </Dialog>
//   );
// }
