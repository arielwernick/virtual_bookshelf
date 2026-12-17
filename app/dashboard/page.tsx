import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import DashboardClient from './DashboardClient';

export const metadata = { title: 'My Shelves' };

export default async function DashboardPage() {
  // Redirect on the server, so a signed-out visit never calls the dashboard
  // API and logs a 401 in the browser console.
  if (!(await getCurrentUser())) redirect('/login');

  return <DashboardClient />;
}
