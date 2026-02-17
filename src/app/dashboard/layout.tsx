import Link from 'next/link';
import { signOut } from '@/lib/auth';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-56 bg-white border-r border-gray-200 flex flex-col">
        <div className="p-4 border-b border-gray-200">
          <Link href="/dashboard/clients" className="text-lg font-semibold text-gray-900">
            Social Media AI
          </Link>
        </div>
        <nav className="p-4 space-y-1">
          <Link
            href="/dashboard/clients"
            className="block px-3 py-2 rounded-lg text-gray-700 hover:bg-gray-100"
          >
            Clients
          </Link>
          <Link
            href="/dashboard/settings"
            className="block px-3 py-2 rounded-lg text-gray-500 hover:bg-gray-100"
          >
            Settings
          </Link>
          <Link
            href="/"
            className="block px-3 py-2 rounded-lg text-gray-500 hover:bg-gray-100"
          >
            Home
          </Link>
          <form action={async () => {
            'use server';
            await signOut({ callbackUrl: '/' });
          }} className="pt-4"
          >
            <button
              type="submit"
              className="block w-full text-left px-3 py-2 rounded-lg text-gray-500 hover:bg-gray-100"
            >
              Sign out
            </button>
          </form>
        </nav>
      </aside>
      <main className="flex-1 overflow-auto">{children}</main>
    </div>
  );
}
