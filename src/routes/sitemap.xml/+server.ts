import { siteUrl } from '$lib/config';
import { getAllPosts, getAllSeries, getAllTags } from '$lib/posts';

export const prerender = true;
export const trailingSlash = 'never';

const escapeXml = (s: string) =>
	s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

export async function GET() {
	const [posts, tags, series] = await Promise.all([getAllPosts(), getAllTags(), getAllSeries()]);
	const entries: { path: string; lastmod?: string }[] = [
		{ path: '/' },
		{ path: '/posts/' },
		{ path: '/tags/' },
		{ path: '/series/' },
		{ path: '/about/' },
		...posts.map((p) => {
			const d = new Date(p.data.date);
			return { path: `/posts/${p.slug.split("/").map(encodeURIComponent).join("/")}/`, lastmod: isNaN(d.getTime()) ? undefined : d.toISOString().slice(0, 10) };
		}),
		...tags.map((t) => ({ path: `/tags/${encodeURIComponent(t.tag.toLowerCase())}/` })),
		...series.map((s) => ({ path: `/series/${encodeURIComponent(s.series.toLowerCase())}/` }))
	];
	const urls = entries
		.map(
			(e) =>
				`  <url><loc>${escapeXml(siteUrl + e.path)}</loc>${e.lastmod ? `<lastmod>${e.lastmod}</lastmod>` : ''}</url>`
		)
		.join('\n');
	const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
	return new Response(body, { headers: { 'Content-Type': 'application/xml; charset=utf-8' } });
}
