import { siteUrl } from '$lib/config';

export const prerender = true;
export const trailingSlash = 'never';

export function GET() {
	const body = `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
	return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
