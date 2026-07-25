'use client';

import { GOAL_DEFAULTS } from '@/constants/defaults';
import { useSwiggyStatus, useTodayPlan } from '@/hooks/use-swiggy';
import { useUserSettings } from '@/hooks/use-user-settings';

/** Shared today-plan fetch: user goals + Swiggy connection gate. Dedupes via React Query. */
export function useEngineTodayPlan(options?: { query?: string; vegOnly?: boolean }) {
  const { goals, settings } = useUserSettings();
  const statusQuery = useSwiggyStatus();
  const connected = statusQuery.data?.connected === true;

  const planQuery = useTodayPlan(connected, {
    query: options?.query ?? 'high protein',
    vegOnly: options?.vegOnly,
    calories: goals.dailyCalories,
    proteinGrams: goals.dailyProtein,
    carbsGrams: GOAL_DEFAULTS.carbsGrams,
    fatGrams: GOAL_DEFAULTS.fatGrams,
    budgetInr: goals.dailyBudget,
  });

  return {
    engine: planQuery.data,
    plan: planQuery.data?.plan,
    feed: planQuery.data?.feed,
    explainability: planQuery.data?.explainability ?? planQuery.data?.plan.explainability,
    planLoading: connected && planQuery.isLoading,
    planError: connected && planQuery.isError,
    planErrorValue: planQuery.error,
    refetchPlan: planQuery.refetch,
    statusLoading: statusQuery.isLoading,
    statusQuery,
    connected,
    goals,
    settings,
  };
}
