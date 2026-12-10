export interface FeedItem {
  slug: string;
  title: string;
  date: string;
  description?: string;
  tags?: string[];
}

export interface FeedChannel {
  siteUrl: string;
  title: string;
  description: string;
}

const escapeXml = (s: string) =>
  s.replace(
    /[<>&'"]/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        "'": "&apos;",
        '"': "&quot;",
      })[c]!,
  );

const validDate = (d: string) => !Number.isNaN(new Date(d).getTime());

/** RSS 2.0 feed. Deterministic: lastBuildDate is the newest post date, not the build time. */
export function buildRss(
  channel: FeedChannel,
  items: FeedItem[],
  limit = 20,
): string {
  const sorted = items
    .filter((i) => validDate(i.date))
    .sort(
      (a, b) =>
        new Date(b.date).getTime() - new Date(a.date).getTime() ||
        a.slug.localeCompare(b.slug),
    )
    .slice(0, limit);
  const feedUrl = `${channel.siteUrl}/rss.xml`;
  const lastBuild = sorted[0]
    ? `\n    <lastBuildDate>${new Date(sorted[0].date).toUTCString()}</lastBuildDate>`
    : "";
  const entries = sorted
    .map((i) => {
      const link = `${channel.siteUrl}/posts/${i.slug.split("/").map(encodeURIComponent).join("/")}/`;
      const cats = (i.tags ?? [])
        .map((t) => `\n      <category>${escapeXml(t)}</category>`)
        .join("");
      return `    <item>
      <title>${escapeXml(i.title)}</title>
      <link>${escapeXml(link)}</link>
      <guid isPermaLink="true">${escapeXml(link)}</guid>
      <pubDate>${new Date(i.date).toUTCString()}</pubDate>${i.description ? `\n      <description>${escapeXml(i.description)}</description>` : ""}${cats}
    </item>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(channel.title)}</title>
    <link>${escapeXml(channel.siteUrl)}/</link>
    <description>${escapeXml(channel.description)}</description>
    <language>en-us</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml"/>${lastBuild}
${entries}
  </channel>
</rss>
`;
}
