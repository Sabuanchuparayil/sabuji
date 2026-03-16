const UNSPLASH_ACCESS_KEY = process.env.UNSPLASH_ACCESS_KEY ?? "";

export interface ImageSuggestion {
  id: string;
  url: string;
  thumbUrl: string;
  description: string | null;
  photographer: string;
  photographerUrl: string;
  downloadUrl: string;
}

interface UnsplashPhoto {
  id: string;
  description: string | null;
  alt_description: string | null;
  urls: { regular: string; thumb: string };
  links: { download_location: string };
  user: { name: string; links: { html: string } };
}

export async function searchImages(
  query: string,
  options?: { page?: number; perPage?: number; orientation?: "landscape" | "portrait" | "squarish" },
): Promise<{ results: ImageSuggestion[]; total: number }> {
  if (!UNSPLASH_ACCESS_KEY) return { results: [], total: 0 };

  const page = options?.page ?? 1;
  const perPage = options?.perPage ?? 12;
  const params = new URLSearchParams({
    query,
    page: String(page),
    per_page: String(perPage),
  });
  if (options?.orientation) params.set("orientation", options.orientation);

  const res = await fetch(`https://api.unsplash.com/search/photos?${params}`, {
    headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` },
  });

  if (!res.ok) return { results: [], total: 0 };

  const data = (await res.json()) as { results: UnsplashPhoto[]; total: number };

  return {
    results: data.results.map((p) => ({
      id: p.id,
      url: p.urls.regular,
      thumbUrl: p.urls.thumb,
      description: p.description ?? p.alt_description,
      photographer: p.user.name,
      photographerUrl: p.user.links.html,
      downloadUrl: p.links.download_location,
    })),
    total: data.total,
  };
}

export async function trackDownload(downloadUrl: string): Promise<void> {
  if (!UNSPLASH_ACCESS_KEY) return;
  if (!downloadUrl.startsWith("https://api.unsplash.com/")) return;
  await fetch(downloadUrl, {
    headers: { Authorization: `Client-ID ${UNSPLASH_ACCESS_KEY}` },
  }).catch(() => {});
}

export async function suggestImagesForContent(
  caption: string,
  platform: string,
  industry?: string,
): Promise<ImageSuggestion[]> {
  const words = caption
    .replace(/[#@]\w+/g, "")
    .replace(/[^\w\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 3);

  if (industry) words.unshift(industry);

  const query = words.slice(0, 3).join(" ");
  if (!query) return [];

  let orientation: "landscape" | "portrait" | "squarish" | undefined;
  const p = platform.toLowerCase();
  if (p === "instagram") orientation = "squarish";
  else if (p === "facebook" || p === "linkedin") orientation = "landscape";

  const { results } = await searchImages(query, { perPage: 6, orientation });
  return results;
}
