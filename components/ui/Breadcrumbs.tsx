import Link from 'next/link';
import { Fragment } from 'react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface BreadcrumbsProps {
  items: BreadcrumbItem[];
  align?: 'left' | 'center';
  className?: string;
}

/**
 * Consistent breadcrumb trail matching the site's content pages
 * (/mcp, /embed-anywhere, /guides, /privacy, /terms).
 */
export function Breadcrumbs({ items, align = 'left', className = 'mb-4' }: BreadcrumbsProps) {
  if (items.length === 0) return null;

  return (
    <nav aria-label="Breadcrumb" className={className}>
      <ol
        className={`flex flex-wrap items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400 ${
          align === 'center' ? 'justify-center' : ''
        }`}
      >
        {items.map((item, idx) => {
          const isLast = idx === items.length - 1;
          return (
            <Fragment key={`${item.label}-${idx}`}>
              {idx > 0 && <li aria-hidden="true">/</li>}
              <li
                className={
                  isLast
                    ? 'text-gray-700 dark:text-gray-300 font-medium max-w-[200px] sm:max-w-xs truncate'
                    : 'max-w-[180px] sm:max-w-xs truncate'
                }
                aria-current={isLast ? 'page' : undefined}
              >
                {item.href && !isLast ? (
                  <Link
                    href={item.href}
                    className="hover:text-gray-700 dark:hover:text-gray-300 transition-colors"
                  >
                    {item.label}
                  </Link>
                ) : (
                  item.label
                )}
              </li>
            </Fragment>
          );
        })}
      </ol>
    </nav>
  );
}
