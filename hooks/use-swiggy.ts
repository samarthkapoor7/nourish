'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MenuItem, Restaurant } from '@/types';
import type { EngineRunResult } from '@/lib/engine/orchestrator';

interface SwiggyAddressesResponse {
  addresses: { addressId: string; label: string }[];
  selectedAddressId: string | null;
}

interface SwiggyRestaurantsResponse {
  restaurants: Restaurant[];
  query: string;
}

interface SwiggyMenuResponse {
  items: MenuItem[];
  query: string;
  restaurantId?: string;
}

export interface SwiggyFoodCartResponse {
  cart: {
    items?: { id?: string; name?: string; quantity?: number; price?: number }[];
    total?: number;
    subtotal?: number;
    deliveryFee?: number;
    restaurantId?: string;
    restaurantName?: string;
    availablePaymentMethods?: string[];
    offers?: { coupon_applied?: { coupon_discount?: number } };
  };
  addressId: string;
  restaurantId: string;
}

export interface SwiggyOrderRequestInput {
  restaurantId: string;
  restaurantName: string;
  itemId: string;
  price: number;
}

export interface SwiggyPlaceOrderResponse {
  cart: SwiggyFoodCartResponse['cart'];
  order: { orderId?: string; message?: string };
  paymentMethod?: string;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const data = await response.json();

  if (!response.ok) {
    const message =
      typeof data.message === 'string' ? data.message : 'Failed to load Swiggy data.';
    const error = new Error(message) as Error & { code?: string };
    error.code = data.error;
    throw error;
  }

  return data as T;
}

export function useSwiggyStatus() {
  return useQuery({
    queryKey: ['swiggy', 'status'],
    queryFn: () => fetchJson<{ connected: boolean }>('/api/swiggy/status'),
  });
}

export function useSwiggyAddresses(enabled: boolean) {
  return useQuery({
    queryKey: ['swiggy', 'addresses'],
    queryFn: () => fetchJson<SwiggyAddressesResponse>('/api/swiggy?resource=addresses'),
    enabled,
  });
}

export function useSwiggyRestaurants(enabled: boolean, query?: string) {
  const params = new URLSearchParams({ resource: 'restaurants' });
  if (query) params.set('query', query);

  return useQuery({
    queryKey: ['swiggy', 'restaurants', query ?? 'default'],
    queryFn: () => fetchJson<SwiggyRestaurantsResponse>(`/api/swiggy?${params}`),
    enabled,
  });
}

/** Runs the real planning engine (lib/engine/orchestrator.ts) for today's optimized plan. Read-only - never builds a cart or places an order. */
export function useTodayPlan(
  enabled: boolean,
  options?: {
    query?: string;
    vegOnly?: boolean;
    calories?: number;
    proteinGrams?: number;
    carbsGrams?: number;
    fatGrams?: number;
    budgetInr?: number;
  },
) {
  const query = options?.query;
  const vegOnly = options?.vegOnly ?? false;
  const calories = options?.calories;
  const proteinGrams = options?.proteinGrams;
  const carbsGrams = options?.carbsGrams;
  const fatGrams = options?.fatGrams;
  const budgetInr = options?.budgetInr;

  const params = new URLSearchParams();
  if (query) params.set('query', query);
  if (vegOnly) params.set('vegOnly', 'true');
  if (calories) params.set('calories', String(calories));
  if (proteinGrams) params.set('protein', String(proteinGrams));
  if (carbsGrams) params.set('carbs', String(carbsGrams));
  if (fatGrams) params.set('fat', String(fatGrams));
  if (budgetInr) params.set('budget', String(budgetInr));

  return useQuery({
    queryKey: [
      'agent',
      'today',
      query ?? 'default',
      vegOnly,
      calories ?? null,
      proteinGrams ?? null,
      carbsGrams ?? null,
      fatGrams ?? null,
      budgetInr ?? null,
    ],
    queryFn: () => fetchJson<EngineRunResult>(`/api/agent/today?${params}`),
    enabled,
  });
}

export function useSwiggyMenu(enabled: boolean, query?: string, restaurantId?: string) {
  const params = new URLSearchParams({ resource: 'menu' });
  if (query) params.set('query', query);
  if (restaurantId) params.set('restaurantId', restaurantId);

  return useQuery({
    queryKey: ['swiggy', 'menu', query ?? 'default', restaurantId ?? 'all'],
    queryFn: () => fetchJson<SwiggyMenuResponse>(`/api/swiggy?${params}`),
    enabled,
  });
}

export function useSelectSwiggyAddress() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (addressId: string) =>
      fetchJson<{ ok: boolean }>('/api/swiggy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addressId }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['swiggy'] });
    },
  });
}

export function useSwiggyLogout() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      fetchJson<{ ok: boolean }>('/api/swiggy/logout', {
        method: 'POST',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['swiggy'] });
    },
  });
}

/** Builds a real Swiggy cart for one meal. Fires only on explicit user action. */
export function useBuildSwiggyFoodCart() {
  return useMutation({
    mutationFn: (input: SwiggyOrderRequestInput) =>
      fetchJson<SwiggyFoodCartResponse>('/api/swiggy/cart', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      }),
  });
}

/** Places a real Swiggy order for the current cart. Fires only after an explicit confirm click. */
export function usePlaceSwiggyOrder() {
  return useMutation({
    mutationFn: (restaurantId: string) =>
      fetchJson<SwiggyPlaceOrderResponse>('/api/swiggy/order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ restaurantId, confirm: true }),
      }),
  });
}

export function isSwiggyCartCapError(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    (error as Error & { code?: string }).code === 'cart_cap_exceeded'
  );
}

export function isSwiggyReauthError(error: unknown): boolean {
  return (
    error instanceof Error &&
    'code' in error &&
    (error as Error & { code?: string }).code === 'reauth_required'
  );
}
