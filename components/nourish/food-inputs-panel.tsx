'use client';

import { Leaf } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FoodInputs {
  mealType: 'any' | 'breakfast' | 'lunch' | 'snack' | 'dinner';
  cuisine: 'any' | 'north indian' | 'south indian' | 'salad' | 'bowls' | 'continental';
  maxBudget: number;
  vegOnly: boolean;
  spiceLevel: 'mild' | 'medium' | 'spicy';
}

interface FoodInputsPanelProps {
  value: FoodInputs;
  onChange: (next: FoodInputs) => void;
}

const MEAL_TYPES = [
  { id: 'any', label: 'Any' },
  { id: 'breakfast', label: 'Breakfast' },
  { id: 'lunch', label: 'Lunch' },
  { id: 'snack', label: 'Snack' },
  { id: 'dinner', label: 'Dinner' },
] as const;

const SPICE_LEVELS = [
  { id: 'mild', label: 'Mild' },
  { id: 'medium', label: 'Medium' },
  { id: 'spicy', label: 'Spicy' },
] as const;

function Segmented<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="bg-muted/70 flex flex-wrap gap-1 rounded-xl p-1">
      {options.map((option) => {
        const active = option.id === value;
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => onChange(option.id)}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors',
              active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function FoodInputsPanel({ value, onChange }: FoodInputsPanelProps) {
  return (
    <section className="card-elevated p-5">
      <div className="mb-4">
        <h3 className="font-heading text-sm font-semibold tracking-tight">Customize food selection</h3>
        <p className="text-muted-foreground mt-1 text-xs">
          These filters apply to meal picks below — not today&apos;s engine plan.
        </p>
      </div>

      <div className="space-y-4">
        <div className="space-y-2">
          <span className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
            Meal type
          </span>
          <Segmented
            options={MEAL_TYPES}
            value={value.mealType}
            onChange={(mealType) => onChange({ ...value, mealType })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="space-y-2">
            <span className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
              Cuisine
            </span>
            <select
              value={value.cuisine}
              onChange={(e) =>
                onChange({ ...value, cuisine: e.target.value as FoodInputs['cuisine'] })
              }
              className="border-border/70 bg-background focus:border-brand/40 focus:ring-brand/15 h-10 w-full rounded-xl border px-3 text-sm outline-none focus:ring-4"
            >
              <option value="any">Any</option>
              <option value="north indian">North Indian</option>
              <option value="south indian">South Indian</option>
              <option value="salad">Salad</option>
              <option value="bowls">Bowls</option>
              <option value="continental">Continental</option>
            </select>
          </label>

          <label className="space-y-2">
            <span className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
              Max budget / meal
            </span>
            <input
              type="number"
              min={120}
              max={800}
              step={10}
              value={value.maxBudget}
              onChange={(e) => onChange({ ...value, maxBudget: Number(e.target.value) || 300 })}
              className="border-border/70 bg-background focus:border-brand/40 focus:ring-brand/15 h-10 w-full rounded-xl border px-3 text-sm outline-none focus:ring-4"
            />
          </label>
        </div>

        <div className="space-y-2">
          <span className="text-muted-foreground text-[11px] font-semibold tracking-[0.08em] uppercase">
            Spice
          </span>
          <Segmented
            options={SPICE_LEVELS}
            value={value.spiceLevel}
            onChange={(spiceLevel) => onChange({ ...value, spiceLevel })}
          />
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...value, vegOnly: !value.vegOnly })}
          className={cn(
            'inline-flex h-10 items-center gap-2 rounded-xl px-4 text-sm font-semibold transition-colors',
            value.vegOnly
              ? 'bg-success/15 text-success'
              : 'border-border/70 text-muted-foreground border bg-transparent',
          )}
        >
          <Leaf className="size-4" />
          {value.vegOnly ? 'Veg only: On' : 'Veg only: Off'}
        </button>
      </div>
    </section>
  );
}
