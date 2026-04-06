import { ClientDetailSkeleton } from '@/components/ui/Skeleton';

export default function ClientDetailLoading() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
      <ClientDetailSkeleton />
    </div>
  );
}
