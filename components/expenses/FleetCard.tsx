import Link from "next/link";
import Icon from "@/components/admin/Icon";
import type { Driver, Vehicle } from "@/lib/expenses/fleet";
import { formatNumber, formatRupees } from "@/lib/expenses/money";
import { formatPhone } from "@/lib/format";
import { FleetStatus } from "./FleetActions";

/** Its state, for the coloured strip down the card's left edge: available, out on a trip, or switched off */
const stateOf = (x: { active: boolean; on_trip: string | null }) => (!x.active ? "is-off" : x.on_trip ? "is-out" : "is-free");

type Stat = { label: string; value: string; tone?: "owed" | "ok" };

/**
 * One vehicle or driver, a full-width row card: a strip in its state's colour, the icon, the name with its status
 * (and a driver's mobile number), its figures as labelled columns on the right, and an arrow. The whole card opens
 * its page. Phones and narrow screens put the figures in a row under the name (admin-mobile.css).
 */
function FleetCard({
  href,
  icon,
  name,
  sample,
  state,
  status,
  extra,
  stats,
}: {
  href: string;
  icon: "car" | "steering";
  name: string;
  sample: boolean;
  state: string;
  status: React.ReactNode;
  extra?: React.ReactNode;
  stats: Stat[];
}) {
  return (
    <article className={`xp-unit ${state}`}>
      <span className="xp-unit-icon" aria-hidden="true">
        <Icon name={icon} size={22} />
      </span>
      <div className="xp-unit-main">
        <p className="xp-unit-title">
          {/* Stretched over the card: clicking anywhere on it opens the page */}
          <Link href={href} className="xp-unit-name xp-cardlink">
            {name}
          </Link>
          {sample && <span className="ap-badge is-sample">Sample</span>}
        </p>
        <p className="xp-unit-sub">
          {status}
          {extra}
        </p>
      </div>
      <dl className="xp-unit-stats">
        {stats.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd className={s.tone ? `is-${s.tone}` : undefined}>{s.value}</dd>
          </div>
        ))}
      </dl>
      <Icon name="chevron" size={18} className="xp-unit-chev" />
    </article>
  );
}

export function VehicleCard({ vehicle: v }: { vehicle: Vehicle }) {
  return (
    <FleetCard
      href={`/admin/expenses/fleet/${v.id}`}
      icon="car"
      name={v.name}
      sample={v.is_sample}
      state={stateOf(v)}
      status={<FleetStatus active={v.active} onTrip={v.on_trip} />}
      extra={<span className="ap-muted">Added {v.created_ist}</span>}
      stats={[
        { label: "Bookings", value: formatNumber(v.trips) },
        { label: "Km", value: formatNumber(v.km) },
        { label: "Fuel", value: formatRupees(v.fuel) },
        { label: "Repairs", value: formatRupees(v.repairs) },
      ]}
    />
  );
}

export function DriverCard({ driver: d }: { driver: Driver }) {
  return (
    <FleetCard
      href={`/admin/expenses/fleet/drivers/${d.id}`}
      icon="steering"
      name={d.name}
      sample={d.is_sample}
      state={stateOf(d)}
      status={<FleetStatus active={d.active} onTrip={d.on_trip} />}
      extra={
        <a href={`tel:+91${d.phone}`} className="xp-unit-phone">
          <Icon name="phone" size={13} /> {formatPhone(d.phone)}
        </a>
      }
      stats={[
        { label: "Bookings", value: formatNumber(d.trips) },
        { label: "To pay", value: d.owed > 0 ? formatRupees(d.owed) : "Settled", tone: d.owed > 0 ? "owed" : "ok" },
      ]}
    />
  );
}
