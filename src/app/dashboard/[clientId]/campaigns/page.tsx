"use client";

import { useParams } from "next/navigation";
import Link from "next/link";
import { CampaignsTab } from "@/components/dashboard/CampaignsTab";

export default function ClientCampaignsPage() {
  const params = useParams();
  const clientId = params.clientId as string;

  return (
    <div className="p-4 md:p-8 max-w-5xl mx-auto space-y-4">
      <div className="flex items-center gap-3 text-sm text-slate-600">
        <Link href={`/dashboard/${clientId}`} className="text-indigo-600 hover:underline">
          ← Back to brand
        </Link>
      </div>
      <CampaignsTab clientId={clientId} canEdit />
    </div>
  );
}
