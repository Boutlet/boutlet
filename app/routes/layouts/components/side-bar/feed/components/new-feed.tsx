interface Props {
  count: number;
}

export default function NewFeed({ count }: Props) {
  return (
    <div className="pointer-events-none absolute top-3 z-20 h-0">
      <div className="flex justify-center">
        <button
          type="button"
          className="pointer-events-auto rounded-full border bg-background/80 px-3 py-1 text-xs font-medium shadow backdrop-blur"
          onClick={() => {
            // (선택) 눌렀을 때 새 글 보러 위로 살짝 올려주기
            // const el = scrollRef.current;
            // if (!el) return;
            // el.scrollTo({ top: 0, behavior: 'smooth' });
            // setNewBadge({ visible: false, unseenTopPx: 0, unseenCount: 0 });
          }}
        >
          New Insights ({count})
        </button>
      </div>
    </div>
  );
}
