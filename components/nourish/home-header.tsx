'use client';

import {
  Search,
  Beef,
  Wallet,
  Leaf,
  Zap,
  LayoutGrid,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FilterChips } from '@/components/ui/filter-chips';
import { FadeUp } from '@/components/motion/fade-up';
import { useSwiggyStatus } from '@/hooks/use-swiggy';
import { useUserSettings } from '@/hooks/use-user-settings';
import { toast } from 'sonner';

export const SEARCH_FILTERS = [
  'all',
  'high-protein',
  'under-budget',
  'vegetarian',
  'quick-delivery',
] as const;
export type SearchFilter = (typeof SEARCH_FILTERS)[number];

const FILTER_LABELS: Record<SearchFilter, string> = {
  all: 'All',
  'high-protein': 'High protein',
  'under-budget': 'Under budget',
  vegetarian: 'Vegetarian',
  'quick-delivery': 'Quick delivery',
};

const FILTER_OPTIONS = [
  { id: 'all', label: 'All', icon: LayoutGrid },
  { id: 'high-protein', label: 'High protein', icon: Beef },
  { id: 'under-budget', label: 'Under budget', icon: Wallet },
  { id: 'vegetarian', label: 'Vegetarian', icon: Leaf },
  { id: 'quick-delivery', label: 'Quick delivery', icon: Zap },
];

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getOrderLabel(): string {
  const hour = new Date().getHours();
  if (hour < 11) return 'Order breakfast';
  if (hour < 15) return 'Order lunch';
  if (hour < 18) return 'Order snack';
  return 'Order dinner';
}

interface HomeHeaderProps {
  searchQuery: string;
  activeFilter: SearchFilter;
  onSearchQueryChange: (query: string) => void;
  onFilterChange: (filter: SearchFilter) => void;
}

export function HomeHeader({
  searchQuery,
  activeFilter,
  onSearchQueryChange,
  onFilterChange,
}: HomeHeaderProps) {
  const { settings } = useUserSettings();
  const statusQuery = useSwiggyStatus();
  const name = settings.name || 'Aryan';
  const connected = statusQuery.data?.connected ?? false;
  const orderQuery = searchQuery.trim() || FILTER_LABELS[activeFilter];

  return (
    <FadeUp>
      <header className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-brand text-xs font-semibold tracking-[0.14em] uppercase">Today</p>
            <h1 className="font-heading mt-1 text-3xl font-semibold tracking-tight sm:text-4xl">
              {getGreeting()}, {name}
            </h1>
            <p className="text-muted-foreground mt-2 max-w-xl text-sm leading-relaxed">
              You&apos;re on track today. I&apos;ve prepared meals that fit your nutrition goals and
              budget.
            </p>
          </div>
          <Button
            size="lg"
            className="btn-shimmer bg-brand text-brand-foreground hover:bg-brand-dark h-11 rounded-xl px-5 font-semibold shadow-[0_10px_28px_rgba(252,128,25,0.28)]"
            onClick={() => {
              if (!connected) {
                window.location.href = '/api/auth/swiggy/login';
                return;
              }

              const query = encodeURIComponent(orderQuery);
              window.open(`https://www.swiggy.com/search?query=${query}`, '_blank', 'noopener');
              toast.success('Opening Swiggy order flow');
            }}
          >
            {getOrderLabel()}
          </Button>
        </div>

        <div className="relative">
          <Search className="text-muted-foreground absolute top-1/2 left-3.5 size-4 -translate-y-1/2" />
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
            placeholder="Search dishes, restaurants..."
            className="border-border/70 bg-card focus:border-brand/40 focus:ring-brand/20 h-12 w-full rounded-2xl border pr-4 pl-11 text-sm outline-none transition focus:ring-4"
          />
        </div>

        <FilterChips
          options={FILTER_OPTIONS}
          value={activeFilter}
          onChange={(id) => onFilterChange(id as SearchFilter)}
          layoutId="dashboard-filter-pill"
        />
      </header>
    </FadeUp>
  );
}
