import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import GameCard from '@/components/game/GameCard';
import { GameCardData } from '@/lib/services/gameService';
import { getHorizontalBentoSpanClass, getImageContainerClass } from '@/lib/bento';
import HorizontalScrollContainer from './HorizontalScrollContainer';

interface HorizontalGameSectionProps {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  categorySlug: string;
  games: GameCardData[];
}

function getCategoryAccent(slug: string): { icon: string; line: string } {
  switch (slug.toLowerCase()) {
    case 'featured':
      return { icon: 'text-amber-400', line: 'from-amber-400/80 via-amber-400/20 to-transparent' };
    case 'action':
      return { icon: 'text-orange-400', line: 'from-orange-400/80 via-orange-400/20 to-transparent' };
    case 'racing':
    case 'driving':
      return { icon: 'text-emerald-400', line: 'from-emerald-400/80 via-emerald-400/20 to-transparent' };
    case 'shooting':
      return { icon: 'text-rose-400', line: 'from-rose-400/80 via-rose-400/20 to-transparent' };
    case 'puzzle':
      return { icon: 'text-violet-400', line: 'from-violet-400/80 via-violet-400/20 to-transparent' };
    case 'sports':
      return { icon: 'text-yellow-400', line: 'from-yellow-400/80 via-yellow-400/20 to-transparent' };
    case 'io':
      return { icon: 'text-cyan-400', line: 'from-cyan-400/80 via-cyan-400/20 to-transparent' };
    case 'adventure':
      return { icon: 'text-sky-400', line: 'from-sky-400/80 via-sky-400/20 to-transparent' };
    default:
      return { icon: 'text-indigo-400', line: 'from-indigo-400/80 via-indigo-400/20 to-transparent' };
  }
}

export default function HorizontalGameSection({
  title,
  icon: Icon,
  categorySlug,
  games,
}: HorizontalGameSectionProps) {
  if (!games || games.length === 0) return null;

  // Display up to 18 games for a rich 2-row horizontal scrollable layout
  const displayGames = games.slice(0, 18);
  const accent = getCategoryAccent(categorySlug);

  return (
    <section className="space-y-2.5 sm:space-y-3">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg sm:text-2xl font-bold text-white flex items-center gap-2 tracking-tight min-w-0">
            <Icon className={`w-5 h-5 shrink-0 ${accent.icon}`} />
            <span className="truncate">{title}</span>
          </h2>
          <Link
            href={`/category/${encodeURIComponent(categorySlug)}`}
            className="group relative z-10 inline-flex items-center gap-1 py-1 px-1.5 -mr-1.5 active:scale-95 text-xs sm:text-sm font-semibold text-zinc-300 hover:text-white transition-all cursor-pointer touch-manipulation shrink-0"
          >
            <span>View more</span>
            <ArrowRight className={`w-3.5 h-3.5 transition-transform duration-150 group-hover:translate-x-0.5 ${accent.icon}`} />
          </Link>
        </div>
        <div className={`h-[2px] w-full rounded-full bg-gradient-to-r ${accent.line}`} />
      </div>

      <HorizontalScrollContainer>
        {displayGames.map((game, index) => {
          const spanClass = getHorizontalBentoSpanClass(index);
          const imageContainerClass = getImageContainerClass(spanClass);

          return (
            <div
              key={`${categorySlug}-${game.slug}-${index}`}
              className={`${spanClass} snap-start h-full`}
            >
              <GameCard
                game={game}
                imageContainerClassName={imageContainerClass}
                priority={index < 4}
              />
            </div>
          );
        })}
      </HorizontalScrollContainer>
    </section>
  );
}
