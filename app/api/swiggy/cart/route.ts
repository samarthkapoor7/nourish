import { NextResponse } from 'next/server';
import { handleSwiggyRouteError } from '@/lib/api/swiggy-route';
import { buildSwiggyCartForMeal } from '@/services/restaurant.service';

interface BuildCartBody {
  restaurantId?: string;
  restaurantName?: string;
  itemId?: string;
  price?: number;
}

/**
 * Builds a real Swiggy cart for a single meal the user explicitly chose to
 * order. Never called during plan generation - only from a user action
 * (see components/nourish/meal-picks.tsx). Returns the real cart Swiggy
 * reports back, not a fabricated summary.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as BuildCartBody;

    if (!body.restaurantId || !body.restaurantName || !body.itemId || typeof body.price !== 'number') {
      return NextResponse.json(
        { error: 'invalid_request', message: 'restaurantId, restaurantName, itemId, and price are required.' },
        { status: 400 },
      );
    }

    const { cart, addressId } = await buildSwiggyCartForMeal({
      restaurantId: body.restaurantId,
      restaurantName: body.restaurantName,
      itemId: body.itemId,
      price: body.price,
    });

    return NextResponse.json({ cart, addressId, restaurantId: body.restaurantId });
  } catch (error) {
    return handleSwiggyRouteError(error);
  }
}
