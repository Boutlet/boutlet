// import type { JsonValue } from '@prisma/client/runtime/library';
// import { useCallback, useEffect, useState } from 'react';
// import translate from 'translate';

// import { Language } from '~/common/config';
// import { Button } from '~/components/ui/button';
// import MarkDown from '~/components/ui/mark-down';
// import { ScrollArea } from '~/components/ui/scroll-area';
// import {
//   Sheet,
//   SheetContent,
//   SheetDescription,
//   SheetTrigger,
// } from '~/components/ui/sheet';
// import type { ClientAiMessage } from '~/hooks/use-ai/types/ai';
// import { useLanguage } from '~/hooks/use-language';
// import useRootLoaderData from '~/hooks/use-root-loader-data';

// interface Thoughts {
//   phase: string;
//   model: string;
//   responseTime: number;
//   content: string;
// }

// interface Props {
//   open: boolean;
//   onOpenChange: (open: boolean) => void;
//   models?: ClientAiMessage['models'];
// }

// export default function FeedSettingsSheet({ open, onOpenChange, models }: Props) {
//   const { t } = useRootLoaderData();
//   const [thoughts, setThoughts] = useState<Thoughts[]>(() => {
//     if (!models) return [];
//     const thoughtsList = [];
//     for (const model of models as any[]) {
//       if (!model.thoughts || model.thoughts.length === 0) continue;
//       const content = model.thoughts.join('');
//       thoughtsList.push({
//         phase: model.action,
//         model: model.model,
//         responseTime: model.responseTime,
//         content,
//       });
//     }
//     thoughtsList; // 최신 순
//     return thoughtsList;
//   });
//   const [language] = useLanguage();

//   const handleTranslate = useCallback(async (models: JsonValue, language: Language) => {
//     if (!models) return [];
//     const thoughtsList = [];
//     for (const model of models as any[]) {
//       if (!model.thoughts || model.thoughts.length === 0) continue;
//       const content = await translate(
//         model.thoughts.join(''),
//         language !== Language.EN ? language : undefined,
//       );
//       thoughtsList.push({
//         phase: model.action,
//         model: model.model,
//         responseTime: model.responseTime,
//         content,
//       });
//     }
//     setThoughts(thoughtsList); // 최신 순
//   }, []);

//   useEffect(() => {
//     handleTranslate(models, language);
//   }, [models, language, handleTranslate]);

//   return (
//     <Sheet open={open} onOpenChange={onOpenChange}>
//       <SheetTrigger
//         render={(props) => (
//           <Button variant="ghost" size="sm" {...props}>
//             t
//           </Button>
//         )}
//       />
//       <SheetContent className="flex h-full max-h-[calc(100dvh-32px)] w-[calc(100vw-32px)] flex-col gap-4 p-6 t:max-w-[480px]!">
//         <div className="mb-4">
//           <SheetDescription className="mr-4 line-clamp-5">{`"${models?.[0]?.askText}"${t.sideBar.ai.aiThoughts}`}</SheetDescription>
//         </div>
//         <ScrollArea className="h-[calc(100vh-500px)] w-full shrink-1 grow-1">
//           <div className="flex flex-col gap-6">
//             {thoughts.map((tho, i) => (
//               <div
//                 key={i}
//                 className="rounded-3xl border bg-muted/20 p-5 dark:bg-muted/50"
//               >
//                 <div className="flex items-center justify-between">
//                   <h5 className="text-base text-foreground/60">
//                     {t.sideBar.ai[tho.phase]}
//                   </h5>
//                   <p className="text-sm text-muted-foreground">
//                     {(tho.responseTime / 1000).toFixed(1)}
//                     {t.sideBar.ai.secondsOfUse}
//                   </p>
//                 </div>
//                 <MarkDown content={tho.content} />
//               </div>
//             ))}
//           </div>
//         </ScrollArea>
//       </SheetContent>
//     </Sheet>
//   );
// }
