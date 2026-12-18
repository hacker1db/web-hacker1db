#!/usr/bin/env node
// Regression gate for issue #68: every `vercel` invocation in a workflow must
// use only flags the pinned Vercel CLI version accepts. CLI 65 dropped `--org`,
// which silently broke production deploys for months.
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const dir = '.github/workflows';
const helpCache = new Map();
const help = (version, sub) => {
	const key = `${version} ${sub}`;
	if (!helpCache.has(key)) {
		const args = ['-y', `vercel@${version}`, ...(sub ? [sub] : []), '--help'];
		let out = '';
		try {
			out = execFileSync('npx', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
		} catch (e) {
			out = `${e.stdout ?? ''}${e.stderr ?? ''}`; // --help may exit non-zero
		}
		const flags = new Set([...out.matchAll(/(?:^|\s)(-[a-zA-Z]|--[a-z][a-z-]*)\b/gm)].map((m) => m[1]));
		helpCache.set(key, flags);
	}
	return helpCache.get(key);
};

const errors = [];
let checked = 0;
for (const file of readdirSync(dir).filter((f) => /\.ya?ml$/.test(f))) {
	const text = readFileSync(join(dir, file), 'utf8');
	const pins = [...text.matchAll(/vercel@(\d+\.\d+\.\d+)/g)].map((m) => m[1]);
	const calls = [...text.matchAll(/^\s*(?:-?\s*run:\s*)?(?:[A-Za-z_]+=\$\()?vercel\s+([^\n|)]*)/gm)];
	if (calls.length && new Set(pins).size !== 1) {
		errors.push(`${file}: vercel is used but not pinned to exactly one version (found: ${pins.join(', ') || 'none'})`);
		continue;
	}
	for (const [, argStr] of calls) {
		const tokens = argStr.replace(/\\$/, '').trim().split(/\s+/);
		const sub = tokens[0] && !tokens[0].startsWith('-') ? tokens[0] : '';
		const allowed = new Set([...help(pins[0], ''), ...help(pins[0], sub || 'deploy')]);
		for (const t of tokens) {
			const flag = t.split('=')[0];
			if (/^--?[a-zA-Z]/.test(flag) && !allowed.has(flag)) {
				errors.push(`${file}: \`vercel ${sub}\` flag ${flag} is not supported by vercel@${pins[0]}`);
			}
		}
		checked++;
	}
}
if (errors.length) {
	console.error(errors.join('\n'));
	process.exit(1);
}
console.log(`OK: ${checked} vercel invocation(s) use supported flags`);
