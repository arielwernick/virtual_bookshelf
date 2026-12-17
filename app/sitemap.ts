import { MetadataRoute } from 'next'
import { getPublicShelves, getPublicVideoItems } from '@/lib/db/queries'
import { isIndexableShelf, isIndexableVideo } from '@/lib/shelf/indexability'
import { buildSharePath } from '@/lib/utils/slug'
import { extractVideoId } from '@/lib/api/youtube'
import { getAllGuides } from '@/lib/utils/guides'

export const dynamic = 'force-dynamic'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'https://virtualbookshelf.app'
  const [shelves, videoItems] = await Promise.all([
    getPublicShelves(),
    getPublicVideoItems(),
  ])

  const shelfUrls = shelves
    .filter(shelf =>
      isIndexableShelf({
        itemCount: shelf.item_count,
        notedItemCount: shelf.noted_item_count,
      })
    )
    .map(shelf => ({
      url: `${baseUrl}${buildSharePath(shelf.name, shelf.share_token)}`,
      lastModified: shelf.updated_at,
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }))

  // One canonical /v/[videoId] entry per indexable video (must have a curator
  // note); keep the most recent lastModified when it appears on multiple shelves.
  const videoLastModified = new Map<string, Date>()
  for (const { external_url, updated_at, notes } of videoItems) {
    if (!isIndexableVideo(notes)) continue
    const videoId = external_url ? extractVideoId(external_url) : null
    if (!videoId) continue
    const existing = videoLastModified.get(videoId)
    if (!existing || updated_at > existing) {
      videoLastModified.set(videoId, updated_at)
    }
  }

  const videoUrls = Array.from(videoLastModified.entries()).map(([videoId, lastModified]) => ({
    url: `${baseUrl}/v/${videoId}`,
    lastModified,
    changeFrequency: 'monthly' as const,
    priority: 0.6,
  }))

  const guideUrls = getAllGuides().map(guide => ({
    url: `${baseUrl}/guides/${guide.slug}`,
    lastModified: guide.updated,
    changeFrequency: 'monthly' as const,
    priority: 0.7,
  }))

  return [
    // No lastModified here: stamping "now" on every request tells crawlers
    // nothing and teaches them to ignore the field on the other entries.
    { url: baseUrl, changeFrequency: 'weekly', priority: 1 },
    { url: `${baseUrl}/import`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/bento-alternative`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/linktree-alternative`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/goodreads-alternative`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/curate-conference-resources`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/embed-anywhere`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/mcp`, changeFrequency: 'monthly', priority: 0.8 },
    { url: `${baseUrl}/books-and-podcasts`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/booktok-bookshelf`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/best-virtual-bookshelf-apps`, changeFrequency: 'monthly', priority: 0.9 },
    { url: `${baseUrl}/privacy`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/terms`, changeFrequency: 'yearly', priority: 0.3 },
    { url: `${baseUrl}/guides`, changeFrequency: 'monthly', priority: 0.7 },
    ...guideUrls,
    ...shelfUrls,
    ...videoUrls,
  ]
}
