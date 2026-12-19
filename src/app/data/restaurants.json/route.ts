import { getRestaurants, getSettings } from "@/lib/data";

export const revalidate = 900; // seconds

/** The restaurant list in its original data/restaurants.json shape. */
export async function GET() {
  const [restaurants, settings] = await Promise.all([getRestaurants(), getSettings()]);
  return Response.json(
    { updated: settings.restaurants_updated, count: restaurants.length, criteria: settings.restaurants_criteria, restaurants },
    { headers: { "Access-Control-Allow-Origin": "*" } },
  );
}
