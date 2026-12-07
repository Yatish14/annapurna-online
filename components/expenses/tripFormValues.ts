/**
 * The booking form's values and their defaults. Kept out of TripForm (a client component) so server pages can
 * use them: a server page importing a value from a "use client" file gets an empty stand-in, not the object.
 */

export type TripFormValues = {
  /** The owner's own use ("Me" as the customer): no customer, total, discount, referrer or advance */
  own_use: boolean;
  vehicle_id: string;
  /** A driver's id, or "self" (no driver: own use only, lib/expenses/tripInput.ts SELF_DRIVER) */
  driver_id: string;
  customer_name: string;
  customer_phone: string;
  start_date: string;
  end_date: string;
  pickup_state: string;
  pickup_city: string;
  drop_state: string;
  drop_city: string;
  round_trip: boolean;
  dest_state: string;
  dest_city: string;
  referrer_name: string;
  referrer_phone: string;
  notes: string;
  odometer_start: string;
  odometer_end: string;
  /** Km typed in instead of the odometer readings */
  km_direct_on: boolean;
  km_direct: string;
  total_amount: string;
  /** Off the total: rupees, or a percentage of the total when discount_mode is "pct" */
  discount_amount: string;
  discount_mode: string;
  discount_reason: string;
  advance_amount: string;
  advance_method: string;
  driver_amount: string;
  fuel_amount: string;
  fuel_litres: string;
};

export const EMPTY_TRIP: TripFormValues = {
  own_use: false,
  vehicle_id: "",
  driver_id: "",
  customer_name: "",
  customer_phone: "",
  start_date: "",
  end_date: "",
  pickup_state: "",
  pickup_city: "",
  drop_state: "",
  drop_city: "",
  round_trip: false,
  dest_state: "",
  dest_city: "",
  referrer_name: "",
  referrer_phone: "",
  notes: "",
  odometer_start: "",
  odometer_end: "",
  km_direct_on: false,
  km_direct: "",
  total_amount: "",
  discount_amount: "",
  discount_mode: "rs",
  discount_reason: "",
  advance_amount: "",
  advance_method: "cash",
  driver_amount: "",
  fuel_amount: "",
  fuel_litres: "",
};

/**
 * The form's values from a booking draft that Annapurna Assist prepared (its checked values, kept on the server by
 * the form's own field names, lib/assistant/draftStore.ts). Anything the draft doesn't have keeps its default.
 */
export function valuesFromDraft(fields: Record<string, string>): TripFormValues {
  const values = { ...EMPTY_TRIP };
  for (const key of Object.keys(EMPTY_TRIP) as (keyof TripFormValues)[]) {
    const value = fields[key];
    if (typeof value !== "string") continue;
    if (key === "round_trip" || key === "km_direct_on" || key === "own_use") values[key] = value === "1";
    else values[key] = value;
  }
  return values;
}
