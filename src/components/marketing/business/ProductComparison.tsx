import Link from "next/link";
import { AGENCY_PLAN_NAMES } from "@/lib/plan-names";
import { BUSINESS_TRIAL_DAYS, BUSINESS_TRIAL_PLAN_NAME } from "@/lib/business-product";

type Row = { label: string; business: string; agency: string };

const ROWS: Row[] = [
  {
    label: "Who it's for",
    business: "One business marketing its own brand",
    agency: "Agencies and teams running marketing for client brands",
  },
  {
    label: "Brands",
    business: "1 to 3 of your own brands, extra brand slots available",
    agency: `1 to 30 client brands, each in its own workspace`,
  },
  {
    label: "Plans",
    business: "Growth, Scale, Pro (Free after the trial)",
    agency: `${AGENCY_PLAN_NAMES.free}, ${AGENCY_PLAN_NAMES.starter}, ${AGENCY_PLAN_NAMES.pro}, ${AGENCY_PLAN_NAMES.enterprise}`,
  },
  {
    label: "Usage is counted in",
    business: "Posts, leads and outreach emails",
    agency: "AI credits shared across all clients",
  },
  {
    label: "Finding customers",
    business: "Lead engine, outreach emails and pipeline CRM",
    agency: "Free prospect audits to open pitches with new clients",
  },
  {
    label: "Customer messages",
    business: "WhatsApp, Messenger and Instagram inbox with AI replies (Pro)",
    agency: "Facebook and Instagram inbox per client workspace",
  },
  {
    label: "Working with others",
    business: "Invite teammates to your brand; 2 inbox seats on Pro, more as an add-on",
    agency: `Client approvals and reporting; up to 10 team members, unlimited on ${AGENCY_PLAN_NAMES.enterprise}`,
  },
  {
    label: "Client portal and white-label",
    business: "Not included",
    agency: `${AGENCY_PLAN_NAMES.enterprise} plan`,
  },
  {
    label: "Start free",
    business: `${BUSINESS_TRIAL_DAYS}-day ${BUSINESS_TRIAL_PLAN_NAME} trial, no card`,
    agency: `${AGENCY_PLAN_NAMES.free} plan, free forever`,
  },
  {
    label: "Sign in at",
    business: "app.sabujipro.com",
    agency: "sabujipro.com",
  },
];

export function ProductComparison() {
  return (
    <div className="overflow-x-auto rounded-2xl" style={{ border: "1px solid var(--border)" }}>
      <table className="w-full min-w-[640px] text-left text-[14px]" style={{ borderCollapse: "collapse" }}>
        <caption className="sr-only">Sabuji Social OS for businesses compared with Sabuji for agencies</caption>
        <thead>
          <tr style={{ background: "var(--background-tertiary)" }}>
            <th scope="col" className="p-4 font-medium" style={{ color: "var(--subtle-foreground)", width: "24%" }} />
            <th scope="col" className="p-4">
              <div className="font-bold" style={{ color: "var(--foreground)" }}>Sabuji Social OS</div>
              <div className="text-[12px] font-normal" style={{ color: "var(--muted-foreground)" }}>For my own business</div>
            </th>
            <th scope="col" className="p-4">
              <div className="font-bold" style={{ color: "var(--foreground)" }}>Sabuji for agencies</div>
              <div className="text-[12px] font-normal" style={{ color: "var(--muted-foreground)" }}>For my clients</div>
            </th>
          </tr>
        </thead>
        <tbody>
          {ROWS.map((row) => (
            <tr key={row.label} style={{ borderTop: "1px solid var(--border)" }}>
              <th scope="row" className="p-4 font-medium align-top" style={{ color: "var(--muted-foreground)" }}>
                {row.label}
              </th>
              <td className="p-4 align-top" style={{ color: "var(--foreground)" }}>{row.business}</td>
              <td className="p-4 align-top" style={{ color: "var(--foreground)" }}>{row.agency}</td>
            </tr>
          ))}
          <tr style={{ borderTop: "1px solid var(--border)" }}>
            <th scope="row" className="p-4" />
            <td className="p-4">
              <Link href="/business/pricing" className="font-semibold no-underline" style={{ color: "var(--primary)" }}>
                Business pricing →
              </Link>
            </td>
            <td className="p-4">
              <Link href="/pricing" className="font-semibold no-underline" style={{ color: "var(--primary)" }}>
                Agency pricing →
              </Link>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
}
