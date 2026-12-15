import { describe, expect, it } from "vitest";
import { buildProspectFindings, decodeEntities, detectSocialPlatforms } from "./prospect-findings";

describe("decodeEntities", () => {
  it("decodes named and numeric entities", () => {
    expect(decodeEntities("AI &amp; Growth &#8212; &#x2014;")).toBe("AI & Growth — —");
  });

  it("leaves out-of-range code points as-is instead of throwing", () => {
    expect(decodeEntities("Bad &#99999999; and &#xFFFFFFFF; here")).toBe("Bad &#99999999; and &#xFFFFFFFF; here");
  });
});

const page = (head: string, body: string) =>
  `<html lang="en"><head>${head}</head><body>${body}</body></html>`;

const goodHead = `
  <title>Retaglobe — Retail analytics for GCC store chains</title>
  <meta name="description" content="Retaglobe gives GCC retail chains live store analytics, footfall forecasts and staffing plans so every branch hits its targets this quarter.">
  <meta property="og:image" content="https://retaglobe.com/og.png">
  <meta name="viewport" content="width=device-width">
  <link rel="canonical" href="https://retaglobe.com/">
  <script type="application/ld+json">{}</script>`;

const longBody = `<h1>Retail analytics</h1><p>${"Real store insight for every branch manager. ".repeat(10)}</p>`;

describe("buildProspectFindings", () => {
  it("quotes the page's own details so two sites get different tips", () => {
    const a = buildProspectFindings(page("<title>Short</title>", "<h1>A</h1>"), "https://sabujipro.com", { title: "Short" });
    const b = buildProspectFindings(page("<title>Tiny</title>", "<h1>B</h1>"), "https://retaglobe.com", { title: "Tiny" });
    expect(a.quickWins).not.toEqual(b.quickWins);
    expect(a.quickWins.join(" ")).toContain("sabujipro.com");
    expect(b.quickWins.join(" ")).toContain("retaglobe.com");
  });

  it("reports title length with the actual title", () => {
    const f = buildProspectFindings(page("", longBody), "https://example.org", { title: "Home" });
    expect(f.quickWins.some((w) => w.includes("“Home”") && w.includes("4 characters"))).toBe(true);
  });

  it("returns at most five wins, highest impact first", () => {
    const f = buildProspectFindings("<html><body><img src=a></body></html>", "http://bare.example", {});
    expect(f.quickWins).toHaveLength(5);
    expect(f.quickWins[0]).toContain("plain http");
  });

  it("credits strengths and names missing networks for a well-built page", () => {
    const html = page(goodHead, `${longBody}<a href="https://www.linkedin.com/company/retaglobe">in</a>`);
    const f = buildProspectFindings(html, "https://retaglobe.com", {
      title: "Retaglobe — Retail analytics for GCC store chains",
      metaDescription:
        "Retaglobe gives GCC retail chains live store analytics, footfall forecasts and staffing plans so every branch hits its targets this quarter.",
      ogImage: "https://retaglobe.com/og.png",
    });
    expect(f.socialPlatforms).toEqual(["LinkedIn"]);
    expect(f.strengths.length).toBeGreaterThanOrEqual(3);
    expect(f.quickWins).toEqual([expect.stringContaining("Only LinkedIn is linked")]);
  });

  it("decodes HTML entities before quoting and measuring", () => {
    const f = buildProspectFindings(page("", longBody), "https://retaglobe.com", { title: "AI &amp; Growth" });
    expect(f.quickWins.some((w) => w.includes("“AI & Growth”") && w.includes("11 characters"))).toBe(true);
  });

  it("counts images without alt text", () => {
    const html = page(goodHead, `${longBody}<img src="a.png" alt="Store"><img src="b.png"><img src="c.png" alt="">`);
    const f = buildProspectFindings(html, "https://retaglobe.com", { title: "x".repeat(40) });
    expect(f.quickWins.some((w) => w.startsWith("2 of 3 images"))).toBe(true);
  });
});

describe("detectSocialPlatforms", () => {
  it("ignores share buttons and post links", () => {
    const html = `
      <a href="https://www.facebook.com/sharer/sharer.php?u=x">share</a>
      <a href="https://twitter.com/intent/tweet?text=x">tweet</a>
      <a href="https://www.instagram.com/p/abc123">post</a>
      <a href="https://www.tiktok.com/@brand">tiktok</a>`;
    expect(detectSocialPlatforms(html)).toEqual(["TikTok"]);
  });
});
