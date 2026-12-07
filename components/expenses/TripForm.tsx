"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { saveTrip, type TripFormState } from "@/app/admin/expenses/bookings/actions";
import Icon from "@/components/admin/Icon";
import Dropdown from "@/components/Dropdown";
import MobileInput from "@/components/MobileInput";
import { formatRupees, PAYMENT_METHODS } from "@/lib/expenses/money";
import type { CustomerChoice } from "@/lib/expenses/trips";
import CustomerCombo from "./CustomerCombo";
import DiscountField from "./DiscountField";
import PlacePicker from "./PlacePicker";
import QuickAddDialog, { type DriverChoice, type VehicleChoice } from "./QuickAddDialog";
import type { TripFormValues } from "./tripFormValues";

type Props = {
  /** Editing an existing booking */
  tripId?: number;
  initial: TripFormValues;
  vehicles: VehicleChoice[];
  drivers: DriverChoice[];
  /** Everyone who has booked before, for the "Customer name" box */
  customers: CustomerChoice[];
  cancelHref: string;
  /** Editing: what the customer has paid and the fuel entered so far (the form can add one more of each) */
  soFar?: { received: number; fuel: number };
  /** A new booking filled in from Annapurna Assist's draft (its id): saving it uses up the draft, so the chat's
   *  Confirm can't save the same booking a second time (4.8) */
  fromDraft?: string;
  /**
   * The owner (the super admin), when own use can be shown: to the owner, who gets "A customer | Me (own use)", or
   * on an own-use booking opened by another admin, who sees it as is (ownUseLocked: they can't switch it)
   */
  owner?: { name: string; mobile: string } | null;
  ownUseLocked?: boolean;
};

/** The list from the server plus any added on this form (the server list has them too after its refresh) */
function withAdded<T extends { id: number; name: string }>(list: T[], added: T[]): T[] {
  const fresh = added.filter((a) => !list.some((x) => x.id === a.id));
  return [...list, ...fresh].sort((a, b) => a.name.localeCompare(b.name, "en", { sensitivity: "base" }));
}

/** Km from the two readings while typing (null until both are there and in order) */
function tripKm(v: Pick<TripFormValues, "odometer_start" | "odometer_end">): number | null {
  if (!v.odometer_start || !v.odometer_end) return null;
  const km = Number(v.odometer_end) - Number(v.odometer_start);
  return Number.isFinite(km) && km >= 0 ? km : null;
}

const dayCount = (start: string, end: string) =>
  start && end && end >= start ? Math.round((Date.parse(end) - Date.parse(start)) / 86_400_000) + 1 : 0;

/**
 * Phones (admin-mobile.css) show the form one step at a time; each section says which step it's in (data-step).
 * The desktop shows every section, as always: there the step changes nothing that's seen.
 */
const STEPS = ["Customer", "Vehicle & dates", "Route", "Money & notes"];
/** Which step a field is in (the data-step of its section), or null if it's outside the steps */
const stepOf = (el: Element | null | undefined) => Number(el?.closest("[data-step]")?.getAttribute("data-step")) || null;
/** Shown? A field on a step that's hidden has no boxes on the screen */
const isShown = (el: Element) => el.getClientRects().length > 0;

/** The driver choice for "No driver: I'll drive it" (as lib/expenses/tripInput.ts SELF_DRIVER) */
const SELF = "self";

export default function TripForm({
  tripId,
  initial,
  vehicles: serverVehicles,
  drivers: serverDrivers,
  customers,
  cancelHref,
  soFar,
  fromDraft,
  owner = null,
  ownUseLocked = false,
}: Props) {
  const isNew = tripId === undefined;
  const [v, setV] = useState<TripFormValues>(initial);
  const [step, setStep] = useState(1);
  /** A field to show once its step is on the screen: "report" shows the browser's message, "focus" just puts the cursor in */
  const after = useRef<{ el: HTMLElement; how: "report" | "focus" } | null>(null);
  const [state, formAction, pending] = useActionState<TripFormState, FormData>(saveTrip, {});
  const form = useRef<HTMLFormElement>(null);
  const alert = useRef<HTMLDivElement>(null);
  // Vehicles and drivers added from this form ("+ New vehicle" / "+ New driver")
  const [addedVehicles, setAddedVehicles] = useState<VehicleChoice[]>([]);
  const [addedDrivers, setAddedDrivers] = useState<DriverChoice[]>([]);
  const [adding, setAdding] = useState<"vehicle" | "driver" | null>(null);
  const vehicles = withAdded(serverVehicles, addedVehicles);
  const drivers = withAdded(serverDrivers, addedDrivers);
  const set = <K extends keyof TripFormValues>(key: K, value: TripFormValues[K]) => setV((old) => ({ ...old, [key]: value }));

  // Switched-off vehicles and drivers only appear when this booking already uses them
  const vehicleChoices = vehicles.filter((x) => x.active || String(x.id) === initial.vehicle_id);
  const driverChoices = drivers.filter((x) => x.active || String(x.id) === initial.driver_id);
  const days = dayCount(v.start_date, v.end_date);
  const received = soFar?.received ?? 0;
  // The discount in rupees (a percentage is worked out from the total, as the server does) and what's left to pay
  const total = v.total_amount !== "" && Number.isFinite(Number(v.total_amount)) ? Number(v.total_amount) : null;
  const discountIn = Number(v.discount_amount) > 0 ? Number(v.discount_amount) : 0;
  const percent = v.discount_mode === "pct";
  const discountRs = total === null ? null : percent ? Math.round((total * discountIn) / 100) : discountIn;
  const payable = total === null ? null : Math.max(total - (discountRs ?? 0), 0);
  const paymentMax = payable !== null ? String(Math.max(payable - received, 0)) : "10000000";
  const off = (active: boolean) => (active ? "" : " (switched off)");
  const vehicleOptions = vehicleChoices.map((x) => ({ value: String(x.id), label: x.name + off(x.active) }));
  // Own use: the owner can also drive it themselves (no driver), first in the list
  const ownUse = Boolean(owner) && v.own_use;
  const selfDriven = ownUse && v.driver_id === SELF;
  const driverOptions = [
    ...(ownUse ? [{ value: SELF, label: "No driver: I'll drive it" }] : []),
    ...driverChoices.map((x) => ({
      value: String(x.id),
      label: `${x.name} · ${x.phone.slice(0, 5)} ${x.phone.slice(5)}${off(x.active)}`,
    })),
  ];
  /**
   * A customer, or Me (own use). Back to a customer, "No driver" isn't a choice any more, and an own-use booking's
   * customer (the owner) is cleared for the real one.
   */
  const setOwnUse = (on: boolean) =>
    setV((old) => {
      const wasOwner = !on && old.customer_phone === owner?.mobile;
      return {
        ...old,
        own_use: on,
        driver_id: !on && old.driver_id === SELF ? "" : old.driver_id,
        customer_name: wasOwner ? "" : old.customer_name,
        customer_phone: wasOwner ? "" : old.customer_phone,
      };
    });
  const methodOptions = Object.entries(PAYMENT_METHODS).map(([value, label]) => ({ value, label }));
  // A field to put the cursor in (dropdowns: their visible box, not the hidden value)
  const fieldEl = (name: string) =>
    form.current?.querySelector<HTMLElement>(`[data-for="${name}"]`) ?? (form.current?.elements.namedItem(name) as HTMLElement | null);

  /** Puts the cursor in a field (and scrolls to it); on a phone, first opens the step it's on */
  function focusField(field: HTMLElement, scroll = true) {
    if (!isShown(field) && stepOf(field)) return goTo(stepOf(field)!, { el: field, how: "focus" });
    field.focus();
    if (scroll) field.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  // After a server error: show it and put the cursor in the field it's about
  useEffect(() => {
    if (!state.error && !state.driverClash) return;
    const field = state.field && fieldEl(state.field);
    if (field instanceof HTMLElement) {
      focusField(field);
    } else {
      alert.current?.scrollIntoView({ block: "center", behavior: "smooth" });
    }
  }, [state]);

  /** Opens a step, then shows the field waiting for it, or starts the step at the top of the screen */
  function goTo(next: number, field: { el: HTMLElement; how: "report" | "focus" } | null = null) {
    after.current = field;
    setStep(next);
  }
  // Only when the step really changed (not when the page first opens: that would undo a link to #money)
  const shownStep = useRef(step);
  useEffect(() => {
    if (shownStep.current === step) return;
    shownStep.current = step;
    const field = after.current;
    after.current = null;
    // (Not "return window.scrollTo(…)": newer browsers return a Promise from it, and React would take it for a clean-up)
    if (!field) {
      window.scrollTo({ top: 0 });
      return;
    }
    // Only form fields have reportValidity; anything else just gets the cursor
    if (field.how === "report" && field.el instanceof HTMLInputElement) field.el.reportValidity();
    else field.el.focus();
    field.el.scrollIntoView({ block: "center" });
  }, [step]);

  /** Next: only when this step's fields are filled in right; otherwise the first wrong one says why */
  function nextStep() {
    const fields = Array.from(form.current?.elements ?? []) as HTMLInputElement[];
    const wrong = fields.find((el) => stepOf(el) === step && el.willValidate && !el.validity.valid);
    if (wrong) wrong.reportValidity();
    else goTo(step + 1);
  }

  /**
   * Saving with a wrong field on a step that's hidden: the browser can't show its message there (nor put the cursor
   * in it), so open that step first. Each wrong field sends an "invalid" event; the first in the form is the one to show.
   */
  function onInvalid() {
    if (after.current) return;
    const fields = Array.from(form.current?.elements ?? []) as HTMLInputElement[];
    const first = fields.find((el) => el.willValidate && !el.validity.valid);
    const where = stepOf(first);
    if (first && where && !isShown(first)) goTo(where, { el: first, how: "report" });
  }

  function submit(allowDriverClash = false) {
    if (!form.current) return;
    const data = new FormData(form.current);
    if (allowDriverClash) data.set("allow_driver_clash", "1");
    startTransition(() => formAction(data));
  }

  return (
    <>
      <form
        ref={form}
        className="xp-form"
        data-step={step}
        onInvalidCapture={onInvalid}
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        {tripId !== undefined && <input type="hidden" name="id" value={tripId} />}
        {fromDraft && <input type="hidden" name="from_draft" value={fromDraft} />}

        <div ref={alert} aria-live="polite">
          {state.error && <p className="ap-alert ap-alert-error">{state.error}</p>}
          {state.driverClash && !pending && (
            <div className="ap-alert ap-alert-warn xp-clash">
              <p>
                <strong>Driver already busy.</strong> {state.driverClash} Save this booking anyway?
              </p>
              <div className="ap-actions">
                <button
                  type="button"
                  className="ap-btn ap-btn-ghost ap-btn-sm"
                  onClick={() => {
                    const driver = fieldEl("driver_id");
                    if (driver) focusField(driver, false);
                  }}
                >
                  Change driver
                </button>
                <button type="button" className="ap-btn ap-btn-gold ap-btn-sm" onClick={() => submit(true)}>
                  Save anyway
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Phones only: where you are. Each step's name opens it (a wrong field is still caught on saving) */}
        <nav className="xp-steps" aria-label="Steps">
          <p>
            Step {step} of {STEPS.length}: <strong>{STEPS[step - 1]}</strong>
          </p>
          <ol>
            {STEPS.map((name, i) => (
              <li key={name} className={i + 1 < step ? "is-done" : i + 1 === step ? "is-now" : ""}>
                <button type="button" onClick={() => goTo(i + 1)} aria-current={i + 1 === step ? "step" : undefined}>
                  {name}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <section className="ap-panel xp-section" data-step="1">
          <h2>
            <Icon name="users" size={18} /> Customer
          </h2>
          {owner && <input type="hidden" name="own_use" value={ownUse ? "1" : ""} />}
          {/* The owner chooses who it's for: a customer, or themselves (own use). Another admin editing an own-use
              booking sees only the owner's card. */}
          {owner && !ownUseLocked && (
            <div className="xp-forwho" role="radiogroup" aria-label="Booked for" data-for="own_use" tabIndex={-1}>
              <button type="button" role="radio" aria-checked={!ownUse} onClick={() => setOwnUse(false)}>
                <Icon name="users" size={16} /> A customer
              </button>
              <button type="button" role="radio" aria-checked={ownUse} onClick={() => setOwnUse(true)}>
                <Icon name="crown" size={16} /> Me <small>own use</small>
              </button>
            </div>
          )}
          {ownUse && owner ? (
            <div className="xp-ownercard">
              <span className="ap-avatar is-owner" aria-hidden="true">
                {owner.name.trim().charAt(0).toUpperCase()}
              </span>
              <div>
                <p>
                  <strong>{owner.name}</strong> <span className="ap-badge xp-mebadge">{ownUseLocked ? "Owner" : "Me"}</span>
                </p>
                <p className="ap-muted">
                  {owner.mobile.slice(0, 5)} {owner.mobile.slice(5)}
                </p>
              </div>
              <p className="xp-ownnote">
                <Icon name="wallet" size={15} /> Own use: nothing is charged. The driver&apos;s pay, fuel and other
                costs of this booking count as a loss in the profit.
              </p>
            </div>
          ) : (
          <div className="xp-grid">
            <div className="ap-field">
              <label htmlFor="trip-customer">Customer name</label>
              <CustomerCombo
                id="trip-customer"
                name="customer_name"
                customers={customers}
                value={v.customer_name}
                phone={v.customer_phone}
                onChange={(name) => set("customer_name", name)}
                onPick={(c) => setV((old) => ({ ...old, customer_name: c.name, customer_phone: c.phone }))}
                onNew={(nameReady) => {
                  // The number in the box belongs to someone else who booked before: clear it for the new customer
                  const typed = v.customer_name.replace(/\s+/g, " ").trim().toLowerCase();
                  if (customers.some((c) => c.phone === v.customer_phone && c.name.toLowerCase() !== typed)) set("customer_phone", "");
                  // Name typed: on to the mobile number. No name yet: the cursor stays in the name box.
                  if (nameReady) window.setTimeout(() => fieldEl("customer_phone")?.focus(), 0);
                }}
              />
            </div>
            <label className="ap-field">
              <span>Customer mobile number</span>
              <MobileInput
                name="customer_phone"
                required
                autoComplete="off"
                value={v.customer_phone}
                onChange={(phone) => set("customer_phone", phone)}
              />
            </label>
          </div>
          )}
        </section>

        <section className="ap-panel xp-section" data-step="2">
          <h2>
            <Icon name="car" size={18} /> Vehicle, driver and dates
          </h2>
          <div className="xp-grid">
            <div className="ap-field">
              <span className="xp-fieldhead">
                <label htmlFor="trip-vehicle">Vehicle</label>
                <button type="button" className="xp-addlink" onClick={() => setAdding("vehicle")}>
                  <Icon name="plus" size={13} /> New vehicle
                </button>
              </span>
              <Dropdown
                id="trip-vehicle"
                name="vehicle_id"
                options={vehicleOptions}
                required
                placeholder={vehicleOptions.length ? "Select vehicle" : "No vehicles yet: add one"}
                requiredMessage="Choose the vehicle."
                value={v.vehicle_id}
                onChange={(id) => set("vehicle_id", id)}
              />
            </div>
            <div className="ap-field">
              <span className="xp-fieldhead">
                <label htmlFor="trip-driver">Driver</label>
                <button type="button" className="xp-addlink" onClick={() => setAdding("driver")}>
                  <Icon name="plus" size={13} /> New driver
                </button>
              </span>
              <Dropdown
                id="trip-driver"
                name="driver_id"
                options={driverOptions}
                required
                placeholder={driverOptions.length ? "Select driver" : "No drivers yet: add one"}
                requiredMessage={ownUse ? "Choose the driver, or No driver if you'll drive it yourself." : "Choose the driver."}
                value={v.driver_id}
                onChange={(id) => set("driver_id", id)}
              />
            </div>
            <label className="ap-field">
              <span>Start date</span>
              <input
                type="date"
                name="start_date"
                required
                min="2020-01-01"
                max="2099-12-31"
                value={v.start_date}
                onChange={(e) => {
                  const start = e.target.value;
                  // Keep the end date on or after the start
                  setV((old) => ({ ...old, start_date: start, end_date: !old.end_date || old.end_date < start ? start : old.end_date }));
                }}
              />
            </label>
            <label className="ap-field">
              <span>End date</span>
              <input
                type="date"
                name="end_date"
                required
                min={v.start_date || "2020-01-01"}
                max="2099-12-31"
                value={v.end_date}
                onChange={(e) => set("end_date", e.target.value)}
              />
              <span className="mob-msg">{days ? `${days} day${days === 1 ? "" : "s"}` : ""}</span>
            </label>
          </div>
        </section>

        <section className="ap-panel xp-section" data-step="3">
          <h2>
            <Icon name="route" size={18} /> Route
          </h2>
          <PlacePicker
            label="Pickup"
            stateName="pickup_state"
            cityName="pickup_city"
            required
            value={{ state: v.pickup_state, city: v.pickup_city }}
            onChange={(p) => setV((old) => ({ ...old, pickup_state: p.state, pickup_city: p.city }))}
          />

          <label className="xp-switch">
            <input
              type="checkbox"
              name="round_trip"
              value="1"
              checked={v.round_trip}
              onChange={(e) => set("round_trip", e.target.checked)}
            />
            <span className="xp-switch-track" aria-hidden="true" />
            <span>
              <strong>Round trip</strong>
              <small>The vehicle comes back to the pickup city</small>
            </span>
          </label>

          {v.round_trip ? (
            <>
              <p className="xp-subhead">Where did it go?</p>
              <PlacePicker
                label="Destination"
                stateName="dest_state"
                cityName="dest_city"
                required
                cityPlaceholder="Search or type the place"
                value={{ state: v.dest_state, city: v.dest_city }}
                onChange={(p) => setV((old) => ({ ...old, dest_state: p.state, dest_city: p.city }))}
              />
              <p className="ap-hint xp-backto">
                <Icon name="undo" size={14} /> Drop: back to {v.pickup_city || "the pickup city"}
              </p>
            </>
          ) : (
            <>
              <p className="xp-subhead">Drop</p>
              <PlacePicker
                label="Drop"
                stateName="drop_state"
                cityName="drop_city"
                required
                value={{ state: v.drop_state, city: v.drop_city }}
                onChange={(p) => setV((old) => ({ ...old, drop_state: p.state, drop_city: p.city }))}
              />
            </>
          )}
        </section>

        {/* Who sent the customer: on phones it goes with the customer, in step 1. Not on own use: no customer. */}
        {!ownUse && (
        <section className="ap-panel xp-section" data-step="1">
          <h2>
            <Icon name="userplus" size={18} /> Referred by <small>optional</small>
          </h2>
          <div className="xp-grid">
            <label className="ap-field">
              <span>Name</span>
              <input
                name="referrer_name"
                maxLength={60}
                autoComplete="off"
                placeholder="Who sent this customer to us"
                required={Boolean(v.referrer_phone)}
                value={v.referrer_name}
                onChange={(e) => set("referrer_name", e.target.value)}
              />
            </label>
            <label className="ap-field">
              <span>Mobile number</span>
              <MobileInput
                name="referrer_phone"
                autoComplete="off"
                placeholder="10-digit number (optional)"
                value={v.referrer_phone}
                onChange={(phone) => set("referrer_phone", phone)}
              />
            </label>
          </div>
        </section>
        )}

        <section className="ap-panel xp-section" id="money" data-step="4">
          <h2>
            <Icon name="rupee" size={18} /> {ownUse ? "Costs, fuel and km" : "Money, fuel and km"}{" "}
            <small>optional, can be filled in later</small>
          </h2>
          {/* Own use: nothing is charged, so no total, payment or discount; only the driver's pay (when there's a driver) */}
          {ownUse ? (
            <>
              <p className="xp-ownloss">
                <Icon name="wallet" size={15} /> Your own use: what it costs (
                {selfDriven ? "fuel and other expenses" : "the driver's pay, fuel and other expenses"}) is taken off the
                month&apos;s profit.
              </p>
              {!selfDriven && (
                <>
                  <p className="xp-subhead">Driver</p>
                  <div className="xp-grid">
                    <label className="ap-field">
                      <span>Driver amount (₹)</span>
                      <input
                        type="number"
                        name="driver_amount"
                        inputMode="decimal"
                        min="0"
                        max="10000000"
                        step="0.01"
                        placeholder="e.g. 1500"
                        value={v.driver_amount}
                        onChange={(e) => set("driver_amount", e.target.value)}
                      />
                    </label>
                  </div>
                </>
              )}
            </>
          ) : (
          <>
          <p className="xp-subhead">Payment</p>
          <div className="xp-grid xp-grid-4">
            <label className="ap-field">
              <span>Total from customer (₹)</span>
              <input
                type="number"
                name="total_amount"
                inputMode="decimal"
                min="0"
                max="10000000"
                step="0.01"
                placeholder="e.g. 12000"
                value={v.total_amount}
                onChange={(e) => set("total_amount", e.target.value)}
              />
            </label>
            <label className="ap-field">
              <span>{isNew ? "Advance received (₹)" : "Add a payment received (₹)"}</span>
              <input
                type="number"
                name="advance_amount"
                inputMode="decimal"
                min="0.01"
                max={paymentMax}
                step="0.01"
                placeholder="e.g. 2000"
                value={v.advance_amount}
                onChange={(e) => set("advance_amount", e.target.value)}
              />
              {soFar && <span className="mob-msg">{formatRupees(soFar.received)} received so far</span>}
            </label>
            <label className="ap-field">
              <span>{isNew ? "Advance paid by" : "Paid by"}</span>
              <Dropdown
                name="advance_method"
                options={methodOptions}
                value={v.advance_method}
                onChange={(method) => set("advance_method", method)}
              />
            </label>
            <label className="ap-field">
              <span>Driver amount (₹)</span>
              <input
                type="number"
                name="driver_amount"
                inputMode="decimal"
                min="0"
                max="10000000"
                step="0.01"
                placeholder="e.g. 1500"
                value={v.driver_amount}
                onChange={(e) => set("driver_amount", e.target.value)}
              />
            </label>
          </div>

          {/* A discount off the total: "+ Add a discount", then a card with ₹ / %, quick picks and what the customer pays */}
          <DiscountField
            amount={v.discount_amount}
            mode={v.discount_mode}
            reason={v.discount_reason}
            total={total}
            onChange={(change) => setV((old) => ({ ...old, ...change }))}
          />
          </>
          )}

          <div className="xp-pair">
            <div>
              <div className="xp-subhead-row">
                <p className="xp-subhead">Fuel</p>
              </div>
              <div className="xp-grid">
                <label className="ap-field">
                  <span>{isNew ? "Fuel amount (₹)" : "Add fuel (₹)"}</span>
                  <input
                    type="number"
                    name="fuel_amount"
                    inputMode="decimal"
                    min="0.01"
                    max="10000000"
                    step="0.01"
                    placeholder="e.g. 3000"
                    required={Boolean(v.fuel_litres)}
                    value={v.fuel_amount}
                    onChange={(e) => set("fuel_amount", e.target.value)}
                  />
                  {soFar && <span className="mob-msg">{formatRupees(soFar.fuel)} fuel so far</span>}
                </label>
                <label className="ap-field">
                  <span>Litres</span>
                  <input
                    type="number"
                    name="fuel_litres"
                    inputMode="decimal"
                    min="0.01"
                    max="9999"
                    step="0.01"
                    placeholder="e.g. 32.5"
                    value={v.fuel_litres}
                    onChange={(e) => set("fuel_litres", e.target.value)}
                  />
                </label>
              </div>
            </div>

            <div>
              {/* Km: the two odometer readings, or typed in directly (same as on the booking's page) */}
              <div className="xp-subhead-row">
                <p className="xp-subhead">Kilometres</p>
                <label className="xp-miniswitch">
                  <input type="checkbox" checked={v.km_direct_on} onChange={(e) => set("km_direct_on", e.target.checked)} />
                  <span className="xp-switch-track" aria-hidden="true" />
                  Enter km directly
                </label>
              </div>
              <input type="hidden" name="km_mode" value={v.km_direct_on ? "direct" : "odometer"} />
              <div className="xp-grid">
                {v.km_direct_on ? (
                  <label className="ap-field">
                    <span>Km travelled</span>
                    <input
                      type="number"
                      name="km_direct"
                      inputMode="numeric"
                      min="0"
                      max="999999"
                      step="1"
                      placeholder="e.g. 340"
                      value={v.km_direct}
                      onChange={(e) => set("km_direct", e.target.value)}
                    />
                  </label>
                ) : (
                  <>
                    <label className="ap-field">
                      <span>Odometer at start</span>
                      <input
                        type="number"
                        name="odometer_start"
                        inputMode="numeric"
                        min="0"
                        max="9999999"
                        step="1"
                        placeholder="e.g. 45120"
                        required={Boolean(v.odometer_end)}
                        value={v.odometer_start}
                        onChange={(e) => set("odometer_start", e.target.value)}
                      />
                    </label>
                    <label className="ap-field">
                      <span>Odometer at end</span>
                      <input
                        type="number"
                        name="odometer_end"
                        inputMode="numeric"
                        min={v.odometer_start || "0"}
                        max="9999999"
                        step="1"
                        placeholder="e.g. 45460"
                        value={v.odometer_end}
                        onChange={(e) => set("odometer_end", e.target.value)}
                      />
                      <span className="mob-msg">{tripKm(v) !== null ? `${tripKm(v)} km travelled` : ""}</span>
                    </label>
                  </>
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="ap-panel xp-section" data-step="4">
          <h2>
            <Icon name="file" size={18} /> Notes <small>optional</small>
          </h2>
          <label className="ap-field">
            <span className="sr-only">Notes</span>
            <textarea
              name="notes"
              rows={3}
              maxLength={500}
              placeholder="Anything else to remember about this booking"
              value={v.notes}
              onChange={(e) => set("notes", e.target.value)}
            />
          </label>
        </section>

        {/* Desktop: Cancel and Save. Phones: Back (after step 1) in place of Cancel, and Next (before the last
            step) in place of Save; admin-mobile.css shows the right ones */}
        <div className="xp-formbar">
          {step > 1 && (
            <button type="button" className="ap-btn ap-btn-ghost xp-stepback" onClick={() => goTo(step - 1)}>
              Back
            </button>
          )}
          <Link href={cancelHref} className="ap-btn ap-btn-ghost xp-formcancel">
            Cancel
          </Link>
          {step < STEPS.length && (
            <button type="button" className="ap-btn ap-btn-gold xp-stepnext" onClick={nextStep} aria-label={`Next: ${STEPS[step]}`}>
              Next <Icon name="arrow" size={16} />
            </button>
          )}
          <button type="submit" className="ap-btn ap-btn-gold xp-formsave" disabled={pending}>
            {pending ? "Saving…" : isNew ? (
              <>
                <Icon name="check" size={16} /> Create booking
              </>
            ) : (
              <>
                <Icon name="check" size={16} /> Save changes
              </>
            )}
          </button>
        </div>
      </form>
      {adding === "vehicle" && (
        <QuickAddDialog
          kind="vehicle"
          onClose={() => setAdding(null)}
          onAdded={(vehicle) => {
            setAddedVehicles((list) => [...list, vehicle]);
            set("vehicle_id", String(vehicle.id));
          }}
        />
      )}
      {adding === "driver" && (
        <QuickAddDialog
          kind="driver"
          onClose={() => setAdding(null)}
          onAdded={(driver) => {
            setAddedDrivers((list) => [...list, driver]);
            set("driver_id", String(driver.id));
          }}
        />
      )}
    </>
  );
}
