-- Persistent cache of LLM-estimated macros for real Swiggy menu items.
--
-- Swiggy's menu APIs never return calories/protein/carbs/fat - there is no
-- "real" source for these numbers, only an estimate. This table caches one
-- LLM estimate per (restaurantId, itemId) so repeated views of the same
-- dish across users/requests never re-trigger the LLM. Server-only: reads
-- and writes go through the service-role client (see
-- services/nutrition.service.ts), never through anon/authenticated roles,
-- so RLS is enabled with no policies - same pattern as
-- swiggy_oauth_sessions.

create table public.dish_nutrition_estimates (
  id uuid primary key default gen_random_uuid(),
  dish_key text not null unique,
  restaurant_id text not null,
  item_id text not null,
  dish_name text not null,
  restaurant_name text,
  calories numeric not null,
  protein_grams numeric not null,
  carbs_grams numeric not null,
  fat_grams numeric not null,
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.dish_nutrition_estimates enable row level security;

create index dish_nutrition_estimates_restaurant_idx
  on public.dish_nutrition_estimates (restaurant_id);
