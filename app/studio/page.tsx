import type { Metadata } from "next";
import Link from "next/link";

import { DoorOpen, Headphones, TriangleAlert } from "lucide-react";

import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { shortGhs } from "@/lib/money";
import {
  fetchCatalogue,
  type Engineer,
  type Package,
  type Room,
  type Service,
} from "@/lib/api/studio";
import { fetchRules } from "@/lib/api/business";
import { publicPage } from "@/lib/site";
import { JsonLd } from "@/components/seo/json-ld";
import { servicesJsonLd } from "@/lib/structured-data";

/**
 * Public studio catalogue — /studio.
 *
 * Ports the "Studio time" and services sections of
 * docs/design/pages/services.html, fed by the live API instead of the
 * template's hardcoded Studio A / Studio B. The marketplace section of that
 * template is deferred with the rest of the professional workflow (ADR-015).
 *
 * Server component, regenerated at most once a minute (ISR). Without
 * `revalidate` Next prerendered it ONCE at build time — so admin price edits
 * never appeared, and a build that could not reach the API baked in the
 * "unavailable" notice until the next deploy.
 *
 * Mobile-first (ADR-013): single column at 390px, grid from md up.
 */

export const revalidate = 60;

export const metadata: Metadata = publicPage({
  title: "Studio time and services",
  description:
    "Clear prices for ONA Records studio rooms and services, before you commit. Engineer included.",
  path: "/studio",
});

export default async function StudioCataloguePage() {
  const [{ rooms, engineers, services, packages, unavailable }, rules] = await Promise.all([fetchCatalogue(), fetchRules()]);

  const offers = servicesJsonLd(services);
  return (
    <>
      {offers ? <JsonLd data={offers} /> : null}
      <SiteHeader />
      <section className="bg-ona-wash border-b border-border-soft">
        <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
          <p className="mb-2 text-[14px] font-bold text-ona-red">Studio</p>
          <h1 className="mb-4 max-w-[20ch] text-[clamp(30px,5vw,46px)] font-bold leading-[1.06] tracking-tight text-ink">
            Clear prices, before you commit
          </h1>
          <p className="max-w-[56ch] text-[17px] leading-relaxed text-ink-dim">
            Every service is priced up front, with the engineer included. Pick what your
            session is for and a time, secure it with a {rules.booking_deposit_percent}% deposit by Mobile Money, and pay
            the balance on the day. Open around the clock, by booking only.
          </p>
        </div>
      </section>
      <main id="main-content" className="mx-auto w-full max-w-6xl px-4 pb-[clamp(72px,10vw,128px)] sm:px-6">
        {unavailable ? <div className="pt-8"><Unavailable /></div> : null}

        {byCategory(services).map(([category, items]) => (
          <Section
            key={category}
            title={category}
            lede={category === "Services" ? "What a session is for, and what it costs." : ""}
            empty="No services are listed right now."
            items={items}
            render={(svc) => <ServiceCard key={svc.id} service={svc} />}
          />
        ))}
        {services.length === 0 ? (
          <Section title="Services" lede="" empty="No services are listed right now." items={services}
            render={(svc) => <ServiceCard key={svc.id} service={svc} />} />
        ) : null}

        <Section
          title="The studio"
          lede="Every session comes with an engineer. Minimum booking is one hour."
          empty="No rooms are open for booking right now."
          items={rooms}
          render={(room) => <RoomCard key={room.id} room={room} />}
        />

        {packages.length ? (
          <Section
            title="Packages"
            lede="Bundles ONA offers at a set price. Ask for one in your booking notes, or call us, and ONA books it for you."
            empty=""
            items={packages}
            render={(p) => <PackageCard key={p.id} pkg={p} />}
          />
        ) : null}

        <Section
          title="Engineers"
          lede="Who you can book with. Every session includes one."
          empty="No engineers are listed right now."
          items={engineers}
          render={(eng) => <EngineerCard key={eng.id} engineer={eng} />}
        />
      </main>
      <SiteFooter />
    </>
  );
}

function Section<T>({
  title,
  lede,
  empty,
  items,
  render,
}: {
  title: string;
  lede: string;
  empty: string;
  items: T[];
  render: (item: T) => React.ReactNode;
}) {
  return (
    <section className="border-t border-border-soft py-10 first-of-type:border-t-0 sm:py-14" aria-labelledby={slug(title)}>
      <div className="mb-7 max-w-[56ch]">
        <h2 id={slug(title)} className="mb-2 text-[clamp(22px,3vw,30px)] font-bold tracking-tight text-ink">
          {title}
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-dim">{lede}</p>
      </div>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border-default bg-surface px-5 py-8 text-center text-[15px] text-ink-mute">
          {empty}
        </p>
      ) : (
        <ul className={`grid gap-4 ${gridFor(items.length)}`}>{items.map(render)}</ul>
      )}
    </section>
  );
}

function RoomCard({ room }: { room: Room }) {
  return (
    <li className="flex flex-col rounded-xl border border-border-default bg-surface p-6 shadow-card">
      <CardIcon icon={DoorOpen} />
      <h3 className="mb-2 text-[19px] font-bold text-ink">{room.name}</h3>
      <p className="mb-4 text-[14px] font-bold text-ink-mute">
        {room.hourly_rate_pesewas
          ? `Room hire ${shortGhs(room.hourly_rate_display)} per hour, plus the service`
          : "Priced by service — see the list above"}
      </p>
      {room.description ? (
        <p className="mb-5 text-[14.5px] leading-relaxed text-ink-dim">{room.description}</p>
      ) : null}
      <dl className="mb-6 mt-auto text-[13.5px] text-ink-dim">
        <div className="flex justify-between border-t border-border-soft py-2">
          <dt>Capacity</dt>
          <dd className="font-bold text-ink">
            {room.capacity} {room.capacity === 1 ? "person" : "people"}
          </dd>
        </div>
        <div className="flex justify-between border-t border-border-soft py-2">
          <dt>Engineer</dt>
          <dd className="font-bold text-ink">Included</dd>
        </div>
      </dl>
      <Button asChild className="h-11 w-full font-bold">
        <Link href={`/register?next=${encodeURIComponent(`/customer/book?room=${room.id}`)}`}>
          Book {room.name}
        </Link>
      </Button>
    </li>
  );
}

function ServiceCard({ service }: { service: Service }) {
  return (
    <li className="flex flex-col rounded-xl border border-border-default bg-surface p-6">
      <h3 className="mb-2 text-[19px] font-bold text-ink">{service.name}</h3>
      <p className="mb-4 flex items-baseline gap-1.5">
        <span className="text-[26px] font-bold leading-none tabular-nums text-ink">{shortGhs(service.base_price_display)}</span>
        <span className="text-[13px] font-bold text-ink-mute">{service.unit_label}</span>
      </p>
      {service.description ? (
        <p className="text-[14.5px] leading-relaxed text-ink-dim">{service.description}</p>
      ) : null}
    </li>
  );
}

function EngineerCard({ engineer }: { engineer: Engineer }) {
  return (
    <li className="rounded-xl border border-border-default bg-surface p-6">
      <CardIcon icon={Headphones} />
      <h3 className="mb-2 text-[19px] font-bold text-ink">{engineer.name}</h3>
      {engineer.specialties.length > 0 ? (
        <p className="mb-3 text-[14px] font-bold text-ink-mute">
          <span className="sr-only">Specialties: </span>
          {engineer.specialties.join(" · ")}
        </p>
      ) : null}
      {engineer.bio ? (
        <p className="text-[14.5px] leading-relaxed text-ink-dim">{engineer.bio}</p>
      ) : null}
    </li>
  );
}

function Unavailable() {
  return (
    <Alert role="status" className="mb-2 border-warn/30 bg-warn-bg text-warn">
      <TriangleAlert aria-hidden="true" />
      <AlertDescription className="text-[14.5px] text-warn">
        Live prices are unavailable at the moment. Please try again shortly — nothing has
        happened to any booking or payment.
      </AlertDescription>
    </Alert>
  );
}

function CardIcon({ icon: Icon }: { icon: typeof DoorOpen }) {
  return (
    <span aria-hidden="true" className="mb-4 grid size-10 place-items-center rounded-lg bg-surface-alt text-ona-blue">
      <Icon className="size-5" />
    </span>
  );
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

function PackageCard({ pkg }: { pkg: Package }) {
  return (
    <li className="flex flex-col rounded-xl border border-border-default bg-surface p-6">
      <h3 className="mb-1 text-[18px] font-bold text-ink">{pkg.name}</h3>
      <p className="mb-3 text-[13.5px] text-ink-mute">
        {pkg.hours} {pkg.hours === 1 ? "hour" : "hours"}
        {pkg.room_name ? ` · ${pkg.room_name}` : ""}
      </p>
      {pkg.description ? <p className="mb-4 text-[14.5px] leading-relaxed text-ink-dim">{pkg.description}</p> : null}
      {pkg.includes.length ? (
        <ul className="mb-5 space-y-1 text-[14px] text-ink">
          {pkg.includes.map((line) => (
            <li key={line} className="flex gap-2">
              <span aria-hidden="true" className="text-ona-red">✓</span>
              {line}
            </li>
          ))}
        </ul>
      ) : null}
      <p className="mt-auto border-t border-border-soft pt-4 text-[22px] font-bold tabular-nums text-ink">{shortGhs(pkg.price_display)}</p>
    </li>
  );
}

/** Columns that fit the count, so one room or engineer is not a third-width card beside two empty slots. */
function gridFor(n: number): string {
  if (n === 1) return "max-w-3xl";
  if (n === 2 || n === 4) return "md:grid-cols-2";
  return "md:grid-cols-2 lg:grid-cols-3";
}

/** Services in ONA's own groups, in catalogue order. Ungrouped ones last, as "Services". */
function byCategory(services: Service[]): [string, Service[]][] {
  const groups = new Map<string, Service[]>();
  for (const s of services) {
    const key = s.category || "Services";
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups.entries()];
}
