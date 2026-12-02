/**
 * JSON-LD builders shared by the competitor "alternative" landing pages.
 * Keeps FAQPage / BreadcrumbList markup consistent and in one place.
 */

export interface FaqItem {
  q: string;
  a: string;
}

export function faqPageJsonLd(items: FaqItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: items.map(({ q, a }) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

export function breadcrumbJsonLd(crumbs: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  };
}

/** An ordered list of named things (e.g. the apps on a comparison page). */
export function itemListJsonLd(name: string, items: { name: string; url: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      url: item.url,
    })),
  };
}

/**
 * An article with its dates and publisher. Search engines and AI answer engines
 * use dateModified to judge freshness.
 */
export function articleJsonLd(article: {
  headline: string;
  description: string;
  url: string;
  image: string;
  dateModified: Date;
  publisherUrl: string;
}) {
  const publisher = { '@type': 'Organization', name: 'Virtual Bookshelf', url: article.publisherUrl };
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.headline,
    description: article.description,
    url: article.url,
    mainEntityOfPage: article.url,
    image: article.image,
    dateModified: article.dateModified.toISOString(),
    author: publisher,
    publisher,
  };
}
