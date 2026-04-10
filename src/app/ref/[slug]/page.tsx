import { redirect } from "next/navigation";

interface Props {
  params: Promise<{ slug: string }>;
}

export default async function ReferralRedirectPage({ params }: Props) {
  const { slug } = await params;
  redirect(`/auth/signup?ref=${encodeURIComponent(slug)}`);
}
