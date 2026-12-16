"use client";

import Link from "next/link";
import { Dialog } from "@/components/ui/Dialog";
import type { ClientsListItem } from "@/hooks/use-clients-list";

export function BrandPickerDialog({
  open,
  brands,
  onClose,
  onPick,
}: {
  open: boolean;
  brands: ClientsListItem[];
  onClose: () => void;
  onPick: (clientId: string) => void;
}) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Which brand is this post for?"
      description="Create post opens that brand's Studio."
    >
      {brands.length === 0 ? (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Add a brand first.{" "}
          <Link href="/dashboard/clients/new" className="font-medium text-indigo-600 hover:underline" onClick={onClose}>
            Create a brand
          </Link>
        </p>
      ) : (
        <ul className="max-h-72 space-y-1 overflow-y-auto">
          {brands.map((brand) => (
            <li key={brand.id}>
              <button
                type="button"
                onClick={() => onPick(brand.id)}
                className="flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-sm text-slate-800 hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-slate-800"
              >
                <span className="truncate font-medium">{brand.businessName}</span>
                <span className="shrink-0 text-xs text-slate-400">Studio</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
