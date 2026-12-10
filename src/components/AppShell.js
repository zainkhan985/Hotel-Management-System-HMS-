'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '../lib/authContext';
import Sidebar from './Sidebar';
import Header from './Header';

const AUTH_ROUTES = new Set([
  '/login',
  '/signup',
  '/verify-email',
  '/forgot-password',
  '/reset-password',
]);

export default function AppShell({ children }) {
  const pathname = usePathname();
  const { user } = useAuth();

  if (AUTH_ROUTES.has(pathname) || !user) {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <Header />
        <main className="flex-1 overflow-y-auto p-6 lg:p-9">
          <div className="max-w-7xl mx-auto w-full pb-12">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
