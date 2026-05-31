import { Skeleton } from "@/components/ui/skeleton";
import { Card } from "@/components/ui/card";

export function OrderCardSkeleton() {
  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-16 rounded-md" />
        <Skeleton className="h-3 w-12" />
      </div>
      <Skeleton className="h-3 w-3/4" />
      <Skeleton className="h-3 w-2/3" />
      <div className="flex gap-1 pt-1">
        <Skeleton className="h-7 flex-1 rounded-md" />
        <Skeleton className="h-7 w-7 rounded-md" />
      </div>
    </Card>
  );
}

export function OrdersColumnsSkeleton() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {[0, 1, 2].map((c) => (
        <div key={c} className="space-y-2">
          <Skeleton className="h-6 w-24 rounded-md" />
          <OrderCardSkeleton />
          <OrderCardSkeleton />
        </div>
      ))}
    </div>
  );
}

export function StatCardSkeleton() {
  return (
    <Card className="p-4 space-y-3">
      <div className="flex items-start justify-between">
        <Skeleton className="h-9 w-9 rounded-lg" />
        <Skeleton className="h-3 w-12" />
      </div>
      <Skeleton className="h-7 w-16" />
      <Skeleton className="h-3 w-24" />
    </Card>
  );
}

export function CustomerOrderStatusSkeleton() {
  return (
    <Card className="p-3 space-y-2">
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-12" />
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-2 flex-1 rounded-full" />
        <Skeleton className="h-2 flex-1 rounded-full" />
        <Skeleton className="h-2 flex-1 rounded-full" />
      </div>
    </Card>
  );
}
