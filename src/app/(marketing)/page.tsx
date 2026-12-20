import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { CTA } from "@/components/public/marketing-ui";
import { db } from "@/lib/db";

export const metadata: Metadata = {
  title: "Field Sales Tracking & Business Accounts",
  description:
    "Track field sales and manage business accounts together with SalesPunch360.",
  alternates: { canonical: "/" },
};

const sales = [
  "GPS-enabled check-ins",
  "Lead & pipeline management",
  "Follow-ups and reminders",
  "Target vs achievement tracking",
  "Powerful reports and analytics",
];
const account = [
  "User and role management",
  "Subscription plans and payments",
  "Invoices and billing history",
  "Company settings and data security",
  "Admin dashboards and reports",
];
const industries = [
  "Retail & FMCG",
  "Distributors",
  "Pharma & Healthcare",
  "Electronics",
  "Furniture",
  "Automotive",
  "Food & Beverage",
  "Construction",
  "And More",
];
const benefits = [
  "Easy to Use",
  "Mobile & Web",
  "Secure & Reliable",
  "Flexible Plans",
  "Dedicated Support",
  "Regular Updates",
];
export default async function Home() {
  const publishedTestimonials = await db.publicTestimonial.findMany({
    where: { isPublished: true },
    orderBy: [{ displayOrder: "asc" }, { createdAt: "desc" }],
    take: 6,
  });
  const testimonials = publishedTestimonials;
  return (
    <>
      <section className="new-hero reference-hero">
        <div className="hero-copy">
          <p className="eyebrow">ONE PLATFORM. COMPLETE BUSINESS CONTROL.</p>
          <h1>
            <span>Track Your Field Sales.</span>
            <em>Manage Your Business.</em>Grow Without Limits.
          </h1>
          <p>
            SalesPunch360 combines real-time sales tracking with powerful
            account and business management — giving you complete visibility,
            control, and growth in one easy-to-use platform.
          </p>
          <div className="button-row">
            <Link className="button" href="/register">
              Start Free Trial
            </Link>
            <Link className="button secondary" href="https://www.youtube.com/shorts/L0A-Fe4BE9I" target="_blank" rel="noopener noreferrer">
              Watch Demo
            </Link>
          </div>
          <div className="hero-trust">
            <span>✓ No credit card required</span>
            <span>✓ Quick setup</span>
            <span>✓ Secure & reliable</span>
            <span>✓ Trusted by growing businesses</span>
          </div>
        </div>
        <div
          className="product-preview photo-hero"
          aria-label="SalesPunch360 field sales visual"
        >
          <Image
            className="reference-marketing-image hero-reference-image"
            src="/marketing/hero-field-sales.png"
            alt="SalesPunch360 field sales tracking on mobile and web"
            fill
            priority
            sizes="(max-width: 760px) calc(100vw - 48px), (max-width: 1000px) calc(100vw - 72px), 480px"
          />
          <div className="hero-note">
            On the Field.
            <br />
            <b>Always Connected.</b>
            <i>↘</i>
          </div>
        </div>
      </section>
      <section className="dual-products reference-products">
        <article className="focus-card sales-focus reference-sales-card">
          <div className="focus-copy">
            <h2>Sales Tracking</h2>
            <h3>Track. Engage. Convert.</h3>
            <p>
              Empower your field team with real-time location tracking,
              check-ins, leads, follow-ups and performance insights.
            </p>
            <ul>
              {sales.map((x) => (
                <li key={x}>✓ {x}</li>
              ))}
            </ul>
            <Link className="focus-link" href="/products/salespunch360">
              Explore Sales Tracking →
            </Link>
          </div>
          <div className="focus-visual photo-card sales-photo">
            <Image
              className="reference-marketing-image"
              src="/marketing/sales-tracking.png"
              alt="Field sales representative using SalesPunch360 tracking"
              fill
              sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 1000px) calc(40vw - 50px), 260px"
            />
            <div className="sales-checkin-card">
              <b>Check-in Successful</b>
              <span>10:24 AM</span>
              <small>HSR Layout, Bengaluru</small>
            </div>
          </div>
        </article>
        <article className="focus-card account-focus reference-account-card">
          <div className="focus-copy">
            <h2>
              Account & Business
              <br />
              Management
            </h2>
            <h3>Control. Manage. Scale.</h3>
            <p>
              Manage your company, users, subscriptions, billing and settings —
              all from a single platform.
            </p>
            <ul>
              {account.map((x) => (
                <li key={x}>✓ {x}</li>
              ))}
            </ul>
            <Link className="focus-link account-link" href="/products/account">
              Explore Account →
            </Link>
          </div>
          <div className="focus-visual photo-card account-photo">
            <Image
              className="reference-marketing-image"
              src="/marketing/account-business.png"
              alt="Business administrator using SalesPunch360 account management"
              fill
              sizes="(max-width: 760px) calc(100vw - 80px), (max-width: 1000px) calc(40vw - 50px), 260px"
            />
            <div className="account-menu-float">
              <b>Business Overview</b>
              <span>▣ Users</span>
              <span>▤ Subscription</span>
              <span>◆ Invoices</span>
              <span>▦ Settings</span>
            </div>
          </div>
        </article>
      </section>
      <section className="industry-section reference-industries">
        <div className="section-heading center">
          <p className="eyebrow">BUILT FOR EVERY INDUSTRY</p>
          <h2>Works for Your Business</h2>
          <p>
            From retail to manufacturing, SalesPunch360 adapts to your industry
            needs.
          </p>
        </div>
        <div className="industry-grid">
          {industries.map((x, i) => (
            <div className={`industry-card industry-${i + 1}`} key={x}>
              <b aria-hidden="true">
                {
                  [
                    <svg key="retail" viewBox="0 0 24 24">
                      <path d="M4 10v10h16V10M3 10l2-6h14l2 6M8 20v-6h5v6M3 10c1 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0 1 2 3 2 4 0" />
                    </svg>,
                    <svg key="distribution" viewBox="0 0 24 24">
                      <path d="M3 6h11v10H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm11 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
                    </svg>,
                    <svg key="pharma" viewBox="0 0 24 24">
                      <path d="M8 18a4 4 0 0 1 0-6l7-7a4 4 0 1 1 6 6l-7 7a4 4 0 0 1-6 0Zm2-8 6 6" />
                    </svg>,
                    <svg key="electronics" viewBox="0 0 24 24">
                      <path d="M3 4h18v13H3zM8 21h8m-4-4v4" />
                    </svg>,
                    <svg key="furniture" viewBox="0 0 24 24">
                      <path d="M6 12V7a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v5M4 11a2 2 0 0 0-2 2v5h20v-5a2 2 0 0 0-4 0v2H6v-2a2 2 0 0 0-2-2Zm1 7v3m14-3v3" />
                    </svg>,
                    <svg key="auto" viewBox="0 0 24 24">
                      <path d="M4 15l2-6h12l2 6v4H4zM7 9l2-4h6l2 4M7 19v2m10-2v2M7 15h.01M17 15h.01" />
                    </svg>,
                    <svg key="food" viewBox="0 0 24 24">
                      <path d="M6 3v8m-3-8v5a3 3 0 0 0 6 0V3M6 11v10M16 3v18m0-18c4 2 5 6 0 10" />
                    </svg>,
                    <svg key="construction" viewBox="0 0 24 24">
                      <path d="M4 14a8 8 0 0 1 16 0M2 14h20v4H2zM9 14V7m6 7V7" />
                    </svg>,
                    <svg key="more" viewBox="0 0 24 24">
                      <circle cx="5" cy="12" r="1.5" />
                      <circle cx="12" cy="12" r="1.5" />
                      <circle cx="19" cy="12" r="1.5" />
                    </svg>,
                  ][i]
                }
              </b>
              <span>{x}</span>
            </div>
          ))}
        </div>
      </section>
      <section
        className="proof-strip reference-proof"
        aria-label="SalesPunch360 business capabilities"
      >
        <div>
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M3 11 12 4l9 7v9H3zM8 20v-6h8v6" />
            </svg>
          </i>
          <b>Connected</b>
          <span>Business Workspaces</span>
        </div>
        <div>
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="M5 4h14v16H5zM8 8h8M8 12h4M9 16l2 2 4-5" />
            </svg>
          </i>
          <b>GPS-enabled</b>
          <span>Field Check-ins</span>
        </div>
        <div>
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
            </svg>
          </i>
          <b>Role-based</b>
          <span>Team Access</span>
        </div>
        <div>
          <i aria-hidden="true">
            <svg viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l4 2" />
            </svg>
          </i>
          <b>Web &amp; Android</b>
          <span>Business Access</span>
        </div>
        <aside
          className="proof-trust"
          aria-label="Trusted by businesses across India"
        >
          ↙{" "}
          <strong>
            Trusted by
            <br />
            Businesses Across India
          </strong>
        </aside>
      </section>
      <section className="why-section reference-why">
        <div className="section-heading center">
          <p className="eyebrow">WHY CHOOSE SALESPUNCH360</p>
          <h2>Everything You Need to Grow</h2>
          <p>
            A complete solution to manage your field sales and business
            operations.
          </p>
        </div>
        <div className="reference-benefits">
          {benefits.map((x, i) => (
            <article className={`benefit-${i + 1}`} key={x}>
              <i aria-hidden="true">
                {
                  [
                    <svg key="easy" viewBox="0 0 24 24">
                      <path d="M3 7h18M7 3v4m10-4v4M5 11h4v4H5zm6 0h4v4h-4zm6 0h2v4h-2zM5 17h4v2H5zm6 0h4v2h-4z" />
                    </svg>,
                    <svg key="devices" viewBox="0 0 24 24">
                      <path d="M3 4h14v11H3zM7 19h6m-3-4v4M19 8h3v11h-6v-2" />
                    </svg>,
                    <svg key="secure" viewBox="0 0 24 24">
                      <path d="M12 3l7 3v5c0 4.5-2.8 7.8-7 10-4.2-2.2-7-5.5-7-10V6zM9 12l2 2 4-5" />
                    </svg>,
                    <svg key="plans" viewBox="0 0 24 24">
                      <path d="M3 21V9h6v12m2 0V3h6v18m2 0v-8h2v8M2 21h20" />
                    </svg>,
                    <svg key="support" viewBox="0 0 24 24">
                      <path d="M4 13v-2a8 8 0 0 1 16 0v2M4 13h3v6H5a2 2 0 0 1-2-2v-2a2 2 0 0 1 1-2Zm16 0h-3v6h2a2 2 0 0 0 2-2v-2a2 2 0 0 0-1-2ZM17 19c-1 2-3 2-5 2" />
                    </svg>,
                    <svg key="updates" viewBox="0 0 24 24">
                      <path d="M20 7v5h-5M4 17v-5h5M6.5 8a7 7 0 0 1 11.5-2l2 2M17.5 16A7 7 0 0 1 6 18l-2-2" />
                    </svg>,
                  ][i]
                }
              </i>
              <div>
                <b>{x}</b>
                <span>
                  {
                    [
                      "Get started in minutes",
                      "Access anywhere",
                      "Your data is safe",
                      "For businesses of all sizes",
                      "We're here to help",
                      "Always improving",
                    ][i]
                  }
                </span>
              </div>
            </article>
          ))}
        </div>
        <div className="why-actions">
          <Link className="button" href="/features">
            Explore All Features →
          </Link>
          <Link href="/security">Security & control →</Link>
        </div>
      </section>
      <section className="testimonial-section reference-testimonials">
        <div className="section-heading center">
          <p className="eyebrow">WHAT OUR CUSTOMERS SAY</p>
          <h2>Trusted by Growing Businesses</h2>
        </div>
        {testimonials.length > 0 ? (
          <>
            <div
              className="testimonial-grid"
              role="region"
              tabIndex={0}
              aria-label="Customer testimonials; scroll horizontally for more stories"
            >
              {testimonials.slice(0, 3).map((item, i) => (
                <article
                  key={item.id}
                  className={i === 1 ? "featured-testimonial" : undefined}
                >
                  <div
                    className="demo-stars"
                    aria-label={`${item.rating} out of 5 stars`}
                  >
                    {"★".repeat(item.rating)}
                    {"☆".repeat(5 - item.rating)}
                  </div>
                  <p>“{item.quote}”</p>
                  <div className="demo-person">
                    {item.imagePath ? (
                      <Image
                        src={
                          item.imagePath.startsWith("public/testimonials/")
                            ? `/api/public/testimonials/${item.id}/image`
                            : item.imagePath
                        }
                        alt={`${item.customerName} portrait`}
                        width={52}
                        height={52}
                        unoptimized
                      />
                    ) : (
                      <i>
                        {item.customerName
                          .split(/\s+/)
                          .slice(0, 2)
                          .map((x) => x[0])
                          .join("")
                          .toUpperCase()}
                      </i>
                    )}
                    <span>
                      <b>{item.customerName}</b>
                      <small>
                        {[item.customerRole, item.companyName]
                          .filter(Boolean)
                          .join(" · ")}
                      </small>
                    </span>
                  </div>
                </article>
              ))}
            </div>
            {testimonials.length > 3 ? (
              <div className="testimonial-dots" aria-hidden="true">
                <i />
                <i className="active" />
                <i />
              </div>
            ) : null}
          </>
        ) : (
          <p className="testimonial-empty">
            Customer stories will be published here soon.
          </p>
        )}
      </section>
      <CTA />
    </>
  );
}
