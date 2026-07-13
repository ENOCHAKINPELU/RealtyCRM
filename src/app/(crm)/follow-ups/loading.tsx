import { Skeleton, TableSkeleton } from '@/components/ui/Skeleton';

export default function Loading() {
  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between mb-2">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-32 rounded-lg" />
      </div>
      <TableSkeleton rows={4} />
      <TableSkeleton rows={4} />
    </div>
  );
}
