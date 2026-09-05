interface SkeletonProps {
  className?: string;
}

/** Squelette générique — préférer aux spinners centrés pour les listes (section 9/14). */
export function Skeleton({ className = "h-4 w-full" }: SkeletonProps) {
  return <div className={`animate-pulse rounded bg-neutral-200 motion-reduce:animate-none ${className}`} />;
}

/** Préfigure une card de liste (élève, école, écriture comptable...) pendant le chargement. */
export function SkeletonListCard() {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-neutral-200 bg-white p-lg">
      <Skeleton className="h-5 w-2/3" />
      <Skeleton className="h-3 w-1/3" />
      <Skeleton className="h-3 w-1/4" />
    </div>
  );
}

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonListCard key={i} />
      ))}
    </div>
  );
}
