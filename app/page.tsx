import {
  ArrowRight,
  BellRing,
  CalendarCheck2,
  CalendarClock,
  Headphones,
  Lock,
  ReceiptText,
  ShieldCheck,
  Smartphone,
  Users,
} from "lucide-react";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { LandingFaq } from "@/components/landing/faq";
import { LandingGallery } from "@/components/landing/gallery";
import { LandingReviews } from "@/components/landing/reviews";
import { SiteFooter } from "@/components/public/site-footer";
import { BOOK_HREF, SiteHeader } from "@/components/public/site-header";
import { Button } from "@/components/ui/button";
import { fetchContact, fetchFaqs, fetchSite } from "@/lib/api/content";
import { MEDIA_UNOPTIMIZED, mediaSrc } from "@/lib/media";
import { fetchCatalogue, type Room, type Service } from "@/lib/api/studio";
import { previewGhs } from "@/lib/api/bookings";
import { shortGhs } from "@/lib/money";
import { fetchRules, type PublicRules } from "@/lib/api/business";
import { publicPage } from "@/lib/site";
import { JsonLd } from "@/components/seo/json-ld";
import { businessJsonLd } from "@/lib/structured-data";

/**
 * Homepage — UI v2 (docs/design/ui-v2.md, landing §1–9).
 *
 * Keeps the ONA identity exactly: the blue→red gradient over the hero
 * photograph, the logo, Lato, the token palette. The page runs: a hero that
 * states the offer and carries the four promises, a bento of guarantees,
 * the booking steps, photos of the studio, live rooms and prices, reviews
 * and real-policy answers.
 *
 * Social proof is real or absent: the reviews are ones people left on
 * Google, chosen and quoted as written by ONA staff in the console, beside
 * a link to the full set on Google (PRODUCT.md forbids inventing any).
 * The hero's words and photo, the gallery and the reviews are edited in the
 * console (/admin/website); rooms and prices come from the API. The page
 * fails soft without the API: built-in hero text and photo, no gallery or
 * reviews section.
 *
 * hero-studio.jpg (the built-in hero until staff upload ONA's own photo) is
 * a stock photograph, not ONA's own room: "Silver and black
 * studio microphone condenser" by Jonathan Velasquez, CC0 (public domain),
 * from Wikimedia Commons. It shows equipment and no people, so it sets a
 * mood without passing another studio off as ONA's. Replace it with ONA's
 * photograph when there is one, under a new file name (the image optimiser
 * and browsers cache by name, so a same-name swap shows the old picture),
 * and check the subject still sits right of centre (object-position).
 */

export const revalidate = 60;

export const metadata: Metadata = publicPage({
  title: { absolute: "ONA Records — Book studio time in Tema" },
  description:
    "Book a recording room and engineer at ONA Records in Tema. Clear hourly prices, Mobile Money, and a slot that is genuinely yours.",
  path: "/",
});

/** The hero as built in, used for any part staff have not set in the console. */
const HERO_DEFAULT = {
  eyebrow: "Recording studio · Tema",
  title: "Record.\nKeep your money safe.",
  body: "Pick a room and an engineer, see the price before you commit, and pay ONA — who holds it until your session.",
};

const SECTION = "py-[clamp(72px,10vw,128px)]";
const WRAP = "mx-auto w-full max-w-6xl px-4 sm:px-6";

const PROMISES = [
  { icon: Headphones, label: "Engineer included" },
  { icon: Smartphone, label: "Mobile Money or bank transfer" },
  { icon: ShieldCheck, label: "Payment held by ONA" },
  { icon: Lock, label: "Prices fixed before you confirm" },
];

const steps = (r: PublicRules) => [
  { title: "Pick a room, engineer and time", body: "Live availability. A slot shown as free is free." },
  { title: "Confirm and pay ONA", body: `See the total first. Secure it with a ${r.booking_deposit_percent}% deposit by Mobile Money; the balance is due on the day.` },
  { title: "ONA confirms it", body: "You get a reference and an invoice by email, and a reminder the day before." },
  { title: "Record", body: "Turn up, plug in, make the thing. Your payment was with ONA the whole time." },
];

const roomHref = (r: Room) => `/register?next=${encodeURIComponent(`/customer/book?room=${r.id}`)}`;

export default async function Home() {
  const [{ rooms, engineers, services, unavailable }, faqs, rules, contact, site] = await Promise.all([
    fetchCatalogue(),
    fetchFaqs(),
    fetchRules(),
    fetchContact(),
    fetchSite(),
  ]);
  const STEPS = steps(rules);
  const hero = site?.hero;
  const heroTitle = (hero?.title || HERO_DEFAULT.title).split("\n");
  const heroImage = hero?.image ?? null;
  const featured = rooms.slice(0, 3);
  // ONA prices by service: a room shows where prices start, not a rate of its own.
  const cheapest = [...services].sort((a, b) => a.base_price_pesewas - b.base_price_pesewas)[0];

  return (
    <>
      <JsonLd data={businessJsonLd(contact, heroImage ? mediaSrc(heroImage.src) : undefined)} />
      <SiteHeader />
      <main id="main-content">
        {/* 2 · Hero — a studio photograph in the brand's colours, the pitch on
            its dark side, and the four promises along its foot. */}
        <section className="bg-ona-hero relative isolate overflow-hidden text-white">
          {heroImage ? (
            <Image
              src={mediaSrc(heroImage.src)}
              alt=""
              fill
              priority
              sizes="100vw"
              unoptimized={MEDIA_UNOPTIMIZED}
              style={{ objectPosition: `${hero?.focus ?? 70}% center` }}
              className="-z-30 object-cover"
            />
          ) : (
            <Image
              src="/hero-studio.jpg"
              alt=""
              fill
              priority
              sizes="100vw"
              className="-z-30 object-cover object-[78%_center] sm:object-[70%_center]"
            />
          )}
          {/* Hue from the brand gradient, light from the photograph. */}
          <div aria-hidden="true" className="bg-ona-gradient absolute inset-0 -z-20 opacity-80 mix-blend-color" />
          {/* Darkness where the words are; the subject stays lit. */}
          <div aria-hidden="true" className="ona-hero-scrim absolute inset-0 -z-10" />

          <div className={`${WRAP} flex min-h-[min(88svh,760px)] flex-col justify-center pb-10 pt-16 sm:pt-24 lg:pt-28`}>
            <div className="max-w-[620px]">
              <p className="ona-rise mb-6 inline-flex items-center gap-2 text-[14px] font-bold text-white/85">
                <RecDot />
                {hero?.eyebrow || HERO_DEFAULT.eyebrow}
              </p>
              <h1 className="ona-rise mb-6 text-[clamp(40px,6.4vw,72px)] font-bold leading-[1.0] tracking-[-0.025em] [animation-delay:70ms]">
                {heroTitle.map((line, i) => (
                  <span key={i} className="block">
                    {line}
                  </span>
                ))}
              </h1>
              <p className="ona-rise mb-9 max-w-[44ch] text-[17px] leading-relaxed text-white/90 [animation-delay:140ms] sm:text-[19px]">
                {hero?.body || HERO_DEFAULT.body}
              </p>
              <div className="ona-rise flex flex-wrap gap-3 [animation-delay:210ms]">
                <Button asChild className="h-13 bg-white px-7 text-[15.5px] font-bold text-ona-red shadow-pop hover:bg-white/90">
                  <Link href={BOOK_HREF}>
                    Book studio time <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-13 border-white/45 bg-white/5 px-7 text-[15.5px] font-bold text-white backdrop-blur-sm hover:border-white hover:bg-white/15 hover:text-white"
                >
                  <Link href="/studio">See rooms &amp; prices</Link>
                </Button>
              </div>
            </div>

            {/* 3 · What every booking includes — facts, not social proof */}
            <ul
              aria-label="What every booking includes"
              className="ona-rise mt-14 grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-white/15 ring-1 ring-white/20 backdrop-blur-md [animation-delay:300ms] lg:mt-20 lg:grid-cols-4"
            >
              {PROMISES.map(({ icon: Icon, label }) => (
                <li key={label} className="ona-hero-cell flex items-center gap-3 px-4 py-4 text-[13.5px] font-bold leading-snug sm:px-5 sm:py-5 sm:text-[14.5px]">
                  <Icon aria-hidden="true" className="size-5 flex-none text-white/85" />
                  {label}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 4 · Bento — the guarantees, the lead tile carries the escrow promise */}
        <section aria-labelledby="why-h" className={`bg-surface-alt ${SECTION}`}>
          <div className={WRAP}>
            <SectionHead
              id="why-h"
              eyebrow="Why ONA"
              title="A booking you can trust with your money"
              body="The booking never lies. What you see as free is free, and what you confirm is held for you."
            />
            <div className="ona-reveal grid gap-4 md:grid-cols-2 lg:grid-cols-3 lg:grid-rows-[auto_auto_auto]">
              {/* Lead tile */}
              <article className="bg-ona-gradient relative grid gap-8 overflow-hidden rounded-xl p-6 text-white sm:p-8 md:col-span-2 lg:row-span-2 lg:grid-cols-[1fr_320px] lg:items-center">
                <div>
                  <ShieldCheck aria-hidden="true" className="mb-5 size-9 text-white/90" />
                  <h3 className="mb-3 max-w-[18ch] text-[clamp(24px,3vw,32px)] font-bold leading-tight tracking-tight">
                    Your money is held, not forwarded
                  </h3>
                  <p className="max-w-[44ch] text-[16px] leading-relaxed text-white/85">
                    Every payment goes to ONA first and stays there until your session happens.
                    Nobody is paid directly, so nobody can disappear with it.
                  </p>
                </div>
                <SessionTicket room={rooms[0]?.name} engineer={engineers[0]?.name} service={services.find((s) => s.price_unit === "hour")} />
              </article>

              <Tile icon={CalendarCheck2} title="A free slot is really free">
                Two bookings can never hold the same room or engineer at once. The database refuses
                it, not just the form.
              </Tile>
              <Tile icon={Lock} title="The price you see is the price">
                Hourly rates are on the page. Your total is shown before you confirm and does not
                change afterwards.
              </Tile>
              <Tile icon={CalendarClock} title="Move or cancel in a few taps">
                Until your session starts, from your bookings page. The slot goes back for someone
                else.
              </Tile>
              <Tile icon={ReceiptText} title="Paperwork, done">
                A booking reference straight away, an invoice by email and a receipt once you have
                paid.
              </Tile>
              <Tile icon={BellRing} title="A reminder the day before">
                So the session never sneaks up on you — with the room, the time and your reference.
              </Tile>
            </div>
          </div>
        </section>

        {/* 4b · Inside ONA — staff-published photos; hidden until there are any */}
        <LandingGallery items={site?.gallery ?? []} className={`bg-surface ${SECTION}`} />

        {/* 5 · How booking works */}
        <section id="how" aria-labelledby="how-h" className={`scroll-mt-20 bg-surface ${SECTION}`}>
          <div className={WRAP}>
            <SectionHead id="how-h" eyebrow="How it works" title="From idea to session in four steps" />
            {/* One path, not four boxes: a rail joins the numbers — down the
                side on a phone, across the top on a wide screen. */}
            <ol className="ona-reveal grid lg:grid-cols-4 lg:gap-6">
              {STEPS.map((s, i) => (
                <li key={s.title} className="relative flex gap-4 pb-9 last:pb-0 lg:block lg:pb-0">
                  {i < STEPS.length - 1 ? (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-1 left-5 top-11 w-px -translate-x-1/2 bg-border-default lg:bottom-auto lg:left-13 lg:top-5 lg:h-px lg:w-[calc(100%-2.5rem)] lg:translate-x-0"
                    />
                  ) : null}
                  <span className="relative grid size-10 flex-none place-items-center rounded-pill bg-ona-red text-[15px] font-bold text-white">
                    {i + 1}
                  </span>
                  <div className="lg:mt-5 lg:pr-4">
                    <h3 className="mb-1.5 text-[17px] font-bold text-ink">{s.title}</h3>
                    <p className="text-[14.5px] leading-relaxed text-ink-dim">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 6 · Rooms & prices, live from the API */}
        <section id="rooms" aria-labelledby="rooms-h" className={`scroll-mt-20 bg-ona-wash ${SECTION}`}>
          <div className={WRAP}>
            <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
              <SectionHead id="rooms-h" eyebrow="Rooms & prices" title="Pick your room" inline />
              <Button asChild variant="outline" className="h-11 bg-surface font-bold">
                <Link href="/studio">
                  All rooms and services <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
            </div>

            {unavailable || featured.length === 0 ? (
              <p className="rounded-xl border border-border-default bg-surface px-6 py-10 text-center text-[15px] text-ink-dim">
                Rooms and prices are taking a moment to load.{" "}
                <Link href="/studio" className="font-bold text-ona-red underline-offset-2 hover:underline">
                  See them on the studio page
                </Link>
                .
              </p>
            ) : (
              <ul className={`ona-reveal grid gap-4 ${featured.length === 1 ? "max-w-3xl" : featured.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3"}`}>
                {featured.map((r) => (
                  <li key={r.id} className="flex flex-col rounded-xl border border-border-default bg-surface p-6 shadow-card">
                    <h3 className="mb-2 text-[19px] font-bold text-ink">{r.name}</h3>
                    {r.description ? (
                      <p className={`mb-4 text-[14.5px] leading-relaxed text-ink-dim ${featured.length > 1 ? "line-clamp-3" : ""}`}>{r.description}</p>
                    ) : null}
                    <p className="mb-6 flex items-center gap-2 text-[13.5px] text-ink-mute">
                      <Users aria-hidden="true" className="size-4" />
                      Up to {r.capacity} {r.capacity === 1 ? "person" : "people"} · engineer included
                    </p>
                    <div className="mt-auto flex items-end justify-between gap-3 border-t border-border-soft pt-4">
                      <p>
                        {r.hourly_rate_pesewas ? (
                          <>
                            <span className="block text-[22px] font-bold leading-none tabular-nums text-ink">{shortGhs(r.hourly_rate_display)}</span>
                            <span className="text-[13px] text-ink-mute">room hire per hour</span>
                          </>
                        ) : cheapest ? (
                          <>
                            <span className="block text-[13px] text-ink-mute">From</span>
                            <span className="block text-[22px] font-bold leading-none tabular-nums text-ink">{shortGhs(cheapest.base_price_display)}</span>
                            <span className="text-[13px] text-ink-mute">{cheapest.unit_label}</span>
                          </>
                        ) : null}
                      </p>
                      <Button asChild className="h-11 font-bold">
                        <Link href={roomHref(r)} aria-label={`Book ${r.name}`}>
                          Book
                        </Link>
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* 6b · Reviews — real Google reviews ONA chose, and the link to all of them */}
        <LandingReviews reviews={site?.reviews ?? []} google={site?.google ?? null} className={`bg-surface-alt ${SECTION}`} />

        {/* 7 · Questions — staff-edited; the section waits for real answers */}
        {faqs && faqs.length ? (
        <section id="faq" aria-labelledby="faq-h" className={`scroll-mt-20 bg-surface ${SECTION}`}>
          <div className={`${WRAP} grid gap-10 lg:grid-cols-[1fr_1.6fr]`}>
            <div>
              <SectionHead
                id="faq-h"
                eyebrow="Questions"
                title="Good to know before you book"
                body="Anything else? Book a session and add a note — ONA reads every one."
                inline
              />
            </div>
            <div>
              <LandingFaq items={faqs.slice(0, 6)} />
              {faqs.length > 6 ? (
                <Link href="/faqs" className="mt-4 inline-flex min-h-11 items-center font-bold text-ona-red hover:underline">
                  All {faqs.length} questions <ArrowRight aria-hidden="true" className="ml-1 size-4" />
                </Link>
              ) : null}
            </div>
          </div>
        </section>
        ) : null}

        {/* 8 · Closing call to action */}
        <section className={`bg-surface pb-[clamp(72px,10vw,128px)]`}>
          <div className={WRAP}>
            <div className="ona-reveal bg-ona-gradient relative overflow-hidden rounded-xl px-6 py-12 text-center text-white sm:px-10 sm:py-16">
              <Image src="/ona-icon.png" alt="" width={56} height={56} className="mx-auto mb-5 rounded-pill bg-white p-1.5 ring-4 ring-white/20" />
              <h2 className="mb-3 text-[clamp(26px,4vw,40px)] font-bold tracking-tight">Ready to make something real?</h2>
              <p className="mx-auto mb-8 max-w-[44ch] text-[16px] leading-relaxed text-white/85">
                Pick a room for this week. It takes about two minutes.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <Button asChild className="h-12 bg-white px-7 text-[15px] font-bold text-ona-red hover:bg-white/90">
                  <Link href={BOOK_HREF}>Book studio time</Link>
                </Button>
                <Button
                  asChild
                  variant="outline"
                  className="h-12 border-white/50 bg-transparent px-7 text-[15px] font-bold text-white hover:border-white hover:bg-white/10 hover:text-white"
                >
                  <Link href="/login">I already have an account</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}

function SectionHead({
  id,
  eyebrow,
  title,
  body,
  inline = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  body?: string;
  inline?: boolean;
}) {
  return (
    <div className={inline ? "max-w-[40ch]" : "mb-10 max-w-[56ch]"}>
      <p className="mb-2 text-[14px] font-bold text-ona-red">{eyebrow}</p>
      <h2 id={id} className="text-[clamp(26px,3.6vw,38px)] font-bold leading-tight tracking-tight text-ink">
        {title}
      </h2>
      {body ? <p className="mt-3 text-[16px] leading-relaxed text-ink-dim">{body}</p> : null}
    </div>
  );
}

/** The red recording light — ONA's one signature mark, used only for what is live or held. */
function RecDot() {
  return <span aria-hidden="true" className="size-2 flex-none rounded-pill bg-ona-red ring-2 ring-ona-red/25" />;
}

const MONEY_STEPS = ["You pay ONA", "ONA holds it", "You record", "ONA settles"];

/**
 * The escrow promise as the thing a customer actually gets: a booking with
 * its money marked as held. Built from the live catalogue; it is labelled an
 * example so nobody reads it as a real booking.
 */
function SessionTicket({ room, engineer, service }: { room?: string; engineer?: string; service?: Service }) {
  const hours = 2;
  return (
    <figure className="rounded-lg bg-surface p-5 text-ink shadow-pop">
      <figcaption className="mb-3 font-mono text-[12px] text-ink-mute">Example booking</figcaption>
      <p className="text-[19px] font-bold leading-tight">{room ?? "Your room"}</p>
      <p className="mt-1 text-[14px] text-ink-dim">Saturday · 2:00 – 4:00 pm</p>
      {service || engineer ? (
        <p className="mt-1 text-[14px] text-ink-dim">
          {[service && `${service.name} · ${hours} hours`, engineer].filter(Boolean).join(" · ")}
        </p>
      ) : null}
      <div className="my-4 border-t border-dashed border-border-default" />
      <div className="flex items-end justify-between gap-3">
        {service ? (
          <p>
            <span className="block text-[13px] text-ink-mute">Total</span>
            <span className="text-[22px] font-bold leading-none tabular-nums">{shortGhs(previewGhs(service.base_price_pesewas * hours))}</span>
          </p>
        ) : <span />}
        <p className="inline-flex items-center gap-2 text-[14px] font-bold text-ona-red">
          <RecDot />
          Held by ONA
        </p>
      </div>
      <ol aria-label="Where your money goes" className="mt-4 grid grid-cols-4 gap-1">
        {MONEY_STEPS.map((s, i) => (
          <li key={s} aria-current={i === 1 ? "step" : undefined} className="text-[12px] leading-tight text-ink-mute">
            <span aria-hidden="true" className={`mb-2 block h-1 rounded-pill ${i < 2 ? "bg-ona-red" : "bg-surface-sunk"}`} />
            <span className={i === 1 ? "font-bold text-ink" : ""}>{s}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

function Tile({ icon: Icon, title, children }: { icon: typeof ShieldCheck; title: string; children: React.ReactNode }) {
  return (
    <article className="rounded-xl border border-border-default bg-surface p-6">
      <span aria-hidden="true" className="mb-4 grid size-10 place-items-center rounded-lg bg-surface-alt text-ona-blue">
        <Icon className="size-5" />
      </span>
      <h3 className="mb-1.5 text-[17px] font-bold text-ink">{title}</h3>
      <p className="text-[14.5px] leading-relaxed text-ink-dim">{children}</p>
    </article>
  );
}
