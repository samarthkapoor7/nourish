import { NextResponse } from 'next/server';
import { handleSwiggyRouteError } from '@/lib/api/swiggy-route';
import { confirmAndPlaceSwiggyOrder } from '@/services/restaurant.service';

interface PlaceOrderBody {
  restaurantId?: string;
  confirm?: boolean;
}

/**
 * Places a REAL Swiggy order for whatever is currently in the user's Food
 * cart. Only ever called from an explicit "confirm order" click in the UI,
 * which must already be showing the real cart total, delivery address, and
 * payment method - never from plan generation or any background job.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as PlaceOrderBody;

    if (!body.restaurantId) {
      return NextResponse.json(
        { error: 'invalid_request', message: 'restaurantId is required.' },
        { status: 400 },
      );
    }

    if (body.confirm !== true) {
      return NextResponse.json(
        { error: 'confirmation_required', message: 'Explicit confirmation is required to place a Swiggy order.' },
        { status: 400 },
      );
    }

    const { cart, order, paymentMethod } = await confirmAndPlaceSwiggyOrder(body.restaurantId);
    return NextResponse.json({ cart, order, paymentMethod });
  } catch (error) {
    return handleSwiggyRouteError(error);
  }
}
