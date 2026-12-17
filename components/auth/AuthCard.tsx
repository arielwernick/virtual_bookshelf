import Link from 'next/link';

/** The page frame the sign-in pages share: brand link, heading, white card. */
export function AuthCard({
  heading,
  children,
  footer,
}: {
  heading: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 dark:from-gray-950 dark:to-gray-900 flex items-center justify-center px-4">
      <div className="max-w-md w-full">
        <div className="text-center mb-8">
          <Link href="/" className="text-2xl font-bold text-gray-900 dark:text-gray-100">
            Virtual Bookshelf
          </Link>
          <h1 className="mt-2 text-gray-600 dark:text-gray-400">{heading}</h1>
        </div>

        <div className="bg-white dark:bg-gray-900 rounded-lg shadow-sm p-8">{children}</div>

        {footer && <p className="mt-8 text-center text-sm text-gray-600 dark:text-gray-400">{footer}</p>}

        <p className="mt-4 text-center text-sm text-gray-500 dark:text-gray-400">
          <Link href="/" className="hover:text-gray-900 dark:hover:text-gray-100 transition-colors">
            ← Back to home
          </Link>
        </p>
      </div>
    </div>
  );
}

export const inputClass =
  'w-full px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg focus:ring-2 focus:ring-gray-900 dark:focus:ring-gray-100 focus:border-transparent bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500';

export const submitClass =
  'w-full py-3 px-4 bg-gray-900 dark:bg-gray-100 text-white dark:text-gray-900 rounded-lg hover:bg-gray-800 dark:hover:bg-gray-200 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed';

export const linkClass = 'text-gray-900 dark:text-gray-100 font-medium hover:underline';

export function FormError({ message }: { message: string }) {
  return (
    <div
      role="alert"
      className="bg-red-50 dark:bg-red-900/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-200 px-4 py-3 rounded-lg text-sm"
    >
      {message}
    </div>
  );
}
