import { MetadataRoute } from 'next';
import { unstable_cache } from 'next/cache';
import dbConnect from '@/lib/mongodb';
import Game from '@/models/Game';
import { getRequestSiteUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

const STATIC_ROUTES = [
  '',
  '/category/new',
  '/category/popular',
  '/category/updated',
  '/category/originals',
  '/category/multiplayer',
  '/category/action',
  '/category/puzzle',
  '/category/racing',
  '/category/sports',
  '/category/adventure',
  '/category/shooting',
  '/category/io',
  '/category/arcade',
  '/leaderboard',
  '/rewards',
  '/faq',
  '/contact',
  '/privacy',
  '/terms',
  '/dmca',
];

const getCachedSitemapData = unstable_cache(
  async () => {
    await dbConnect();

    const [games, categories] = await Promise.all([
      Game.find({ status: 'published' })
        .select('slug updatedAt createdAt')
        .sort({ createdAt: -1 })
        .limit(10000)
        .lean(),
      Game.distinct('category', { status: 'published' }),
    ]);

    const serializedGames = games.map((game: { slug: string; updatedAt?: Date; createdAt?: Date }) => ({
      slug: String(game.slug),
      lastModified: new Date(game.updatedAt || game.createdAt || new Date()).toISOString(),
    }));

    const validCategories = Array.from(
      new Set(
        categories
          .filter((c: unknown): c is string => typeof c === 'string' && c.trim() !== '')
          .map((c: string) => c.trim().toLowerCase())
      )
    );

    return { games: serializedGames, categories: validCategories };
  },
  ['sitemap-data'],
  { revalidate: 43200, tags: ['published-games'] }
);

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = await getRequestSiteUrl();

  try {
    const { games, categories } = await getCachedSitemapData();
    const now = new Date();

    const staticRoutes: MetadataRoute.Sitemap = STATIC_ROUTES.map((route) => ({
      url: `${baseUrl}${route}`,
      lastModified: now,
      changeFrequency: (route === '' || route.startsWith('/category') || route === '/leaderboard') ? 'daily' as const : 'monthly' as const,
      priority: route === '' ? 1.0 : route.startsWith('/category') ? 0.85 : route === '/leaderboard' || route === '/rewards' ? 0.7 : 0.4,
    }));

    const seenRoutes = new Set(STATIC_ROUTES);
    const categoryRoutes: MetadataRoute.Sitemap = categories
      .filter((category) => !seenRoutes.has(`/category/${category}`))
      .map((category) => ({
        url: `${baseUrl}/category/${encodeURIComponent(category)}`,
        lastModified: now,
        changeFrequency: 'daily' as const,
        priority: 0.8,
      }));

    const gameRoutes: MetadataRoute.Sitemap = games.map((game) => ({
      url: `${baseUrl}/games/${encodeURIComponent(game.slug)}`,
      lastModified: new Date(game.lastModified),
      changeFrequency: 'weekly' as const,
      priority: 0.8,
    }));

    return [...staticRoutes, ...categoryRoutes, ...gameRoutes];
  } catch (error) {
    console.error(`Sitemap generation error:`, error);
    return [
      {
        url: baseUrl,
        lastModified: new Date(),
        changeFrequency: 'daily' as const,
        priority: 1,
      }
    ];
  }
}
