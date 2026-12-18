import { siteConfig, siteUrl } from "$lib/config";
import { getAllPosts } from "$lib/posts";
import { buildRss } from "$lib/rss";

export const prerender = true;
export const trailingSlash = "never";

export async function GET() {
  const posts = await getAllPosts();
  const body = buildRss(
    { siteUrl, title: siteConfig.title, description: siteConfig.description },
    posts.map((p) => ({
      slug: p.slug,
      title: p.data.title,
      date: p.data.date,
      description: p.data.subtitle || p.excerpt,
      tags: p.data.tags,
    })),
  );
  return new Response(body, {
    headers: { "Content-Type": "application/rss+xml; charset=utf-8" },
  });
}
