export type IndustryPulseConfig = {
  slug: string;
  headline: string;
  subheadline: string;
  body: string;
  seoTitle: string;
  seoDescription: string;
  statLine?: string;
};

export const INDUSTRY_PULSE_CONFIGS: Record<string, IndustryPulseConfig> = {
  restaurants: {
    slug: "restaurants",
    headline: "How strong is your restaurant online?",
    subheadline: "84% of UAE restaurants score below 50 on marketing presence.",
    body: "Enter your website and get a free Pulse score in 30 seconds — see what's costing you reservations and walk-ins.",
    statLine: "Restaurants with scores above 60 get 2× more discovery from Google and social.",
    seoTitle: "Free Restaurant Marketing Score Check UAE | Sabuji Pro",
    seoDescription: "Check your restaurant's digital presence score free. See SEO, social, and brand gaps in 30 seconds.",
  },
  salons: {
    slug: "salons",
    headline: "Is your salon visible where clients search?",
    subheadline: "Most UAE salons lose bookings to competitors with stronger Instagram and Google presence.",
    body: "Run a free Pulse Check on your salon website — no signup required to see your score.",
    seoTitle: "Free Salon & Beauty Marketing Score | Sabuji Pro",
    seoDescription: "Free digital presence score for salons and beauty businesses in the UAE.",
  },
  clinics: {
    slug: "clinics",
    headline: "Patients search online before they book.",
    subheadline: "Clinics scoring below 40 miss up to half of new patient discovery.",
    body: "Check your clinic's marketing health in 30 seconds — website, social, and trust signals scored.",
    seoTitle: "Free Clinic Digital Presence Score UAE | Sabuji Pro",
    seoDescription: "Free Pulse Check for clinics and healthcare — SEO, social, and brand score.",
  },
  retail: {
    slug: "retail",
    headline: "Are shoppers finding your store online?",
    subheadline: "Retail shops with weak digital presence lose foot traffic every day.",
    body: "Enter your store website for a free score — see exactly where you're losing customers.",
    seoTitle: "Free Retail Shop Marketing Score | Sabuji Pro",
    seoDescription: "Free digital marketing score for retail shops in the UAE.",
  },
  agencies: {
    slug: "agencies",
    headline: "Does your agency eat its own cooking?",
    subheadline: "Agencies scoring below 60 struggle to win pitches against digitally sharp competitors.",
    body: "Benchmark your agency's presence free — impress prospects with your own Pulse Report.",
    seoTitle: "Free Agency Digital Presence Score | Sabuji Pro",
    seoDescription: "Free marketing presence score for digital agencies.",
  },
};
