import 'server-only';
import { getSwiggyAddressIdFromCookies, setSwiggyAddressCookie } from '@/lib/swiggy/address';
import { callSwiggyTool, callSwiggyToolDetailed } from '@/lib/swiggy/client';
import { SWIGGY_FOOD_CART_CAP_INR } from '@/lib/swiggy/config';
import {
  SwiggyCartCapExceededError,
  SwiggyReauthRequiredError,
  SwiggyToolError,
} from '@/lib/swiggy/errors';
import {
  formatSwiggyAddressLabel,
  isRestaurantAvailable,
  normalizeAddresses,
  normalizeFoodCartPayload,
  normalizeFoodCouponsPayload,
  normalizeMenuSearchPayload,
  normalizeRestaurantMenuPayload,
  normalizeRestaurantsPayload,
} from '@/lib/swiggy/normalize';
import { deleteSwiggySession, getCurrentSwiggySession } from '@/lib/swiggy/session';
import type {
  SwiggyAddress,
  SwiggyApplyFoodCouponParams,
  SwiggyFetchFoodCouponsParams,
  SwiggyFetchFoodCouponsResult,
  SwiggyFoodCartResult,
  SwiggyGetFoodCartParams,
  SwiggyGetRestaurantMenuParams,
  SwiggyPlaceFoodOrderResult,
  SwiggyRestaurantMenuResult,
  SwiggySearchMenuParams,
  SwiggySearchMenuResult,
  SwiggySearchRestaurantsParams,
  SwiggySearchRestaurantsResult,
  SwiggyUpdateFoodCartParams,
} from '@/lib/swiggy/types';

function uniqueQueries(values: string[]): string[] {
  const seen = new Set<string>();
  return values.filter((value) => {
    const trimmed = value.trim();
    if (!trimmed || seen.has(trimmed.toLowerCase())) return false;
    seen.add(trimmed.toLowerCase());
    return true;
  });
}

export interface SwiggyAddressOption {
  addressId: string;
  label: string;
}

/**
 * Resolves the caller's Swiggy session and clears it if Swiggy reports it
 * as expired/invalid, so a dead session id never lingers in cookies or the
 * database. Throws SwiggyReauthRequiredError either way when there's no
 * valid session - callers (route handlers, server actions) should catch
 * this and redirect to /api/auth/swiggy/login.
 */
async function withSwiggySession<T>(fn: (accessToken: string) => Promise<T>): Promise<T> {
  const session = await getCurrentSwiggySession();
  if (!session) {
    throw new SwiggyReauthRequiredError('No active Swiggy session - sign in with Swiggy first.');
  }

  try {
    return await fn(session.accessToken);
  } catch (error) {
    if (error instanceof SwiggyReauthRequiredError) {
      await deleteSwiggySession(session.id);
    }
    throw error;
  }
}

/**
 * get_addresses (Food/Instamart): the user's saved delivery addresses.
 * No parameters - per docs, agents must let the user choose one before
 * calling any tool that needs an addressId.
 */
export async function getSwiggyAddressOptions(): Promise<SwiggyAddressOption[]> {
  return withSwiggySession(async (accessToken) => {
    const response = await callSwiggyToolDetailed<unknown>(
      'food',
      'get_addresses',
      {},
      accessToken,
    );

    const addresses = normalizeAddresses(response.data);
    return addresses.map((address) => ({
      addressId: address.addressId,
      label: formatSwiggyAddressLabel(address, {
        message: response.message,
        textContent: response.textContent,
      }),
    }));
  });
}

export async function getSwiggyAddresses(): Promise<SwiggyAddress[]> {
  return withSwiggySession(async (accessToken) => {
    const response = await callSwiggyToolDetailed<unknown>(
      'food',
      'get_addresses',
      {},
      accessToken,
    );
    return normalizeAddresses(response.data);
  });
}

/**
 * search_restaurants (Food): addressId and query are both required by the
 * docs. Only surface restaurants with availabilityStatus "OPEN" to users,
 * per the tools' own agent guidance.
 */
export async function searchSwiggyRestaurants(
  params: SwiggySearchRestaurantsParams,
): Promise<SwiggySearchRestaurantsResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'search_restaurants',
      { addressId: params.addressId, query: params.query, offset: params.offset },
      accessToken,
    );
    return normalizeRestaurantsPayload(data);
  });
}

export async function searchSwiggyRestaurantsWithFallback(
  addressId: string,
  query: string,
): Promise<{ result: SwiggySearchRestaurantsResult; query: string }> {
  const restaurantQueries = uniqueQueries([
    query,
    'popular',
    'nearby',
    'best rated',
    'biryani',
    'pizza',
    'north indian',
  ]);

  for (const candidateQuery of restaurantQueries) {
    const result = await searchSwiggyRestaurants({ addressId, query: candidateQuery });
    const viable = result.restaurants.filter(isRestaurantAvailable);
    if (viable.length > 0) {
      return { result: { ...result, restaurants: viable }, query: candidateQuery };
    }
  }

  return searchSwiggyRestaurants({ addressId, query: 'popular' }).then((result) => ({
    result,
    query: 'popular',
  }));
}

/**
 * search_menu (Food): find dishes by name. Returns items with customization
 * details when available. Use restaurantIdOfAddedItem to scope to one outlet.
 */
export async function searchSwiggyMenu(
  params: SwiggySearchMenuParams,
): Promise<SwiggySearchMenuResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'search_menu',
      {
        addressId: params.addressId,
        query: params.query,
        restaurantIdOfAddedItem: params.restaurantIdOfAddedItem,
        vegFilter: params.vegFilter,
        offset: params.offset,
      },
      accessToken,
    );
    return normalizeMenuSearchPayload(data);
  });
}

/**
 * get_restaurant_menu (Food): browse a restaurant's menu by category.
 */
export async function getSwiggyRestaurantMenu(
  params: SwiggyGetRestaurantMenuParams,
): Promise<SwiggyRestaurantMenuResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'get_restaurant_menu',
      {
        addressId: params.addressId,
        restaurantId: params.restaurantId,
        page: params.page,
        pageSize: params.pageSize,
      },
      accessToken,
    );
    return normalizeRestaurantMenuPayload(data);
  });
}

/**
 * Resolves the delivery address for Swiggy tool calls. Uses the cookie if
 * set; otherwise picks the first saved address (sorted by last order date
 * per Swiggy docs) and persists it for subsequent requests.
 */
export async function resolveSwiggyAddressId(): Promise<string> {
  const stored = await getSwiggyAddressIdFromCookies();
  if (stored) return stored;

  const addresses = await getSwiggyAddresses();
  if (addresses.length === 0) {
    throw new SwiggyReauthRequiredError(
      'No delivery addresses found on your Swiggy account. Add one in the Swiggy app first.',
    );
  }

  const addressId = addresses[0].addressId;
  await setSwiggyAddressCookie(addressId);
  return addressId;
}

// ---------------------------------------------------------------------------
// Food cart + order. Cart-building only ever happens on demand (a user
// clicking "order this meal") - never during plan generation. Placing an
// order only ever happens from confirmAndPlaceSwiggyOrder, gated behind an
// explicit user confirmation shown a real cart total/address/payment method.
// ---------------------------------------------------------------------------

/**
 * update_food_cart (Food): adds items to the caller's server-side cart for
 * one restaurant. Per Swiggy's docs this returns no visible cart state -
 * always follow with getSwiggyFoodCart to show the user what's in it.
 */
async function updateSwiggyFoodCart(params: SwiggyUpdateFoodCartParams): Promise<void> {
  await withSwiggySession(async (accessToken) => {
    await callSwiggyTool<unknown>(
      'food',
      'update_food_cart',
      {
        restaurantId: params.restaurantId,
        cartItems: params.cartItems,
        addressId: params.addressId,
        restaurantName: params.restaurantName,
      },
      accessToken,
    );
  });
}

/**
 * get_food_cart (Food): the only way to see current cart contents/total -
 * it's server-side state, never carried in our own response objects.
 */
async function getSwiggyFoodCart(params: SwiggyGetFoodCartParams): Promise<SwiggyFoodCartResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'get_food_cart',
      { addressId: params.addressId, restaurantName: params.restaurantName },
      accessToken,
    );
    return normalizeFoodCartPayload(data);
  });
}

/**
 * fetch_food_coupons (Food): coupons available for the cart's restaurant.
 * Only COD-eligible coupons are usable - v1 doesn't support online payment.
 */
async function fetchSwiggyFoodCoupons(
  params: SwiggyFetchFoodCouponsParams,
): Promise<SwiggyFetchFoodCouponsResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'fetch_food_coupons',
      {
        restaurantId: params.restaurantId,
        addressId: params.addressId,
        couponCode: params.couponCode,
      },
      accessToken,
    );
    return normalizeFoodCouponsPayload(data);
  });
}

/**
 * apply_food_coupon (Food): applies a coupon and returns the updated cart.
 * Only call with a coupon already confirmed COD-eligible.
 */
async function applySwiggyFoodCoupon(
  params: SwiggyApplyFoodCouponParams,
): Promise<SwiggyFoodCartResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'apply_food_coupon',
      { couponCode: params.couponCode, addressId: params.addressId, cartId: params.cartId },
      accessToken,
    );
    return normalizeFoodCartPayload(data);
  });
}

/**
 * place_food_order (Food): places a REAL, non-idempotent COD order. Not
 * exported - the only sanctioned entry point is confirmAndPlaceSwiggyOrder,
 * which requires the caller to have just shown the user the cart and
 * received explicit confirmation.
 *
 * Swiggy Builders Club v1 is COD-only. Always pass an explicit paymentMethod
 * — omitting it now fails with "No payment method selected".
 */
async function placeSwiggyFoodOrder(
  addressId: string,
  paymentMethod: string,
): Promise<SwiggyPlaceFoodOrderResult> {
  return withSwiggySession(async (accessToken) => {
    const data = await callSwiggyTool<unknown>(
      'food',
      'place_food_order',
      { addressId, paymentMethod },
      accessToken,
    );
    return (data ?? {}) as SwiggyPlaceFoodOrderResult;
  });
}

/** Prefer Cash (COD) from cart methods; Swiggy rejects the literal "COD" string. */
export function resolveCodPaymentMethod(available?: string[]): string {
  const methods = (available ?? []).map((method) => method.trim()).filter(Boolean);
  const cashExact = methods.find((method) => /^cash$/i.test(method));
  if (cashExact) return cashExact;

  const cashLike = methods.find(
    (method) => /cash\s*on\s*delivery/i.test(method) || /^cod$/i.test(method) || /cash/i.test(method),
  );
  // Swiggy MCP: use "Cash" for cash on delivery — "COD" is rejected as unsupported.
  return cashLike && !/^cod$/i.test(cashLike) ? cashLike : 'Cash';
}

export interface OrderableMeal {
  restaurantId: string;
  restaurantName: string;
  itemId: string;
  /** Known price from the menu/plan - checked against the cap before any cart call. */
  price: number;
}

/**
 * Builds a real Swiggy cart for a single planned meal, strictly on demand
 * (a user clicking "order this meal" - never during plan generation, see
 * runNourishPlanningCycle). Checks the ₹1000 Builders Club cap against the
 * meal's known price *before* touching the cart, so a doomed order fails
 * clearly here instead of only surfacing at place_food_order.
 *
 * Bounded MCP calls: update_food_cart, get_food_cart, and - only if a
 * COD-eligible coupon exists - one fetch_food_coupons + one
 * apply_food_coupon. Never retried, never polled.
 */
export async function buildSwiggyCartForMeal(
  meal: OrderableMeal,
): Promise<{ cart: SwiggyFoodCartResult; addressId: string }> {
  if (!meal.restaurantId || !meal.itemId) {
    throw new SwiggyToolError(
      "Couldn't verify which restaurant this dish is from, so it can't be ordered from here - try again from a restaurant's own menu.",
    );
  }

  if (meal.price >= SWIGGY_FOOD_CART_CAP_INR) {
    throw new SwiggyCartCapExceededError(meal.price, SWIGGY_FOOD_CART_CAP_INR);
  }

  const addressId = await resolveSwiggyAddressId();

  await updateSwiggyFoodCart({
    restaurantId: meal.restaurantId,
    restaurantName: meal.restaurantName,
    addressId,
    cartItems: [{ itemId: meal.itemId, quantity: 1 }],
  });

  let cart = await getSwiggyFoodCart({ addressId, restaurantName: meal.restaurantName });

  try {
    const coupons = await fetchSwiggyFoodCoupons({ restaurantId: meal.restaurantId, addressId });
    const codCoupon = (coupons.coupons ?? []).find(
      (coupon) => coupon.code && coupon.requiresOnlinePayment !== true,
    );
    if (codCoupon?.code) {
      cart = await applySwiggyFoodCoupon({ couponCode: codCoupon.code, addressId });
    }
  } catch {
    // Coupons are a nice-to-have; a failure here shouldn't block a valid cart.
  }

  return { cart, addressId };
}

/**
 * Places the order for whatever is currently in the user's Food cart. Only
 * call this from a route that has just shown the user the real cart total,
 * delivery address, and payment method and received an explicit confirm -
 * place_food_order is not idempotent and not reversible here.
 *
 * Always places with Cash on Delivery (`paymentMethod: "Cash"`) — Swiggy Builders Club v1.
 * Do not send `"COD"`; Swiggy rejects that string and expects `"Cash"` or `"UPI"`.
 */
export async function confirmAndPlaceSwiggyOrder(
  expectedRestaurantId: string,
): Promise<{ cart: SwiggyFoodCartResult; order: SwiggyPlaceFoodOrderResult; paymentMethod: string }> {
  const addressId = await resolveSwiggyAddressId();

  // Re-fetch immediately before placing - cart state is server-side truth
  // and may have drifted (price/stock/coupon) since it was last shown.
  const cart = await getSwiggyFoodCart({ addressId });

  const cartRestaurantId =
    typeof cart.restaurantId === 'string' ? cart.restaurantId : undefined;
  if (cartRestaurantId && cartRestaurantId !== expectedRestaurantId) {
    throw new SwiggyToolError(
      "Your Swiggy cart no longer matches this meal - it may have changed in the Swiggy app or expired. Add the item again to retry.",
    );
  }

  const total = typeof cart.total === 'number' ? cart.total : undefined;
  if (typeof total === 'number' && total >= SWIGGY_FOOD_CART_CAP_INR) {
    throw new SwiggyCartCapExceededError(total, SWIGGY_FOOD_CART_CAP_INR);
  }

  const paymentMethod = resolveCodPaymentMethod(cart.availablePaymentMethods);
  const order = await placeSwiggyFoodOrder(addressId, paymentMethod);

  return { cart, order, paymentMethod };
}
