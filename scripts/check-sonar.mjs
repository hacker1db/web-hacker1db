#!/usr/bin/env node
// Preflight for the SonarQube Cloud scan. The scanner reports a missing, expired
// and mis-scoped token with the same "Not authorized or organization not found",
// so name the actual cause. This never skips the scan and never prints the token.
import { readFileSync } from 'node:fs';

const host = process.env.SONAR_HOST_URL || 'https://sonarcloud.io';
const token = process.env.SONAR_TOKEN;

const fail = (message) => {
	console.error(`::error::${message}`);
	process.exit(1);
};

const props = Object.fromEntries(
	readFileSync('sonar-project.properties', 'utf8')
		.split('\n')
		.filter((line) => /^\s*[^#\s][^=]*=/.test(line))
		.map((line) => {
			const i = line.indexOf('=');
			return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
		})
);
const organization = props['sonar.organization'];
const projectKey = props['sonar.projectKey'];
if (!organization || !projectKey) {
	fail('sonar-project.properties must set sonar.organization and sonar.projectKey');
}
if (!token) {
	fail(`SONAR_TOKEN secret is not set. Add a SonarQube Cloud token that can analyze ${projectKey} in ${organization}.`);
}

const get = async (path) => {
	try {
		const res = await fetch(new URL(path, host), {
			headers: { Authorization: `Bearer ${token}` },
			signal: AbortSignal.timeout(15_000)
		});
		return { status: res.status, body: await res.json().catch(() => ({})) };
	} catch {
		return fail(`Cannot reach SonarQube Cloud at ${host}`);
	}
};

const auth = await get('/api/authentication/validate');
if (auth.status >= 500) fail(`SonarQube Cloud returned HTTP ${auth.status}`);
if (auth.body.valid !== true) fail('SONAR_TOKEN is invalid, expired or revoked. Rotate it.');

const project = await get(`/api/components/show?component=${encodeURIComponent(projectKey)}`);
if (project.status !== 200) {
	fail(`SONAR_TOKEN cannot read project ${projectKey} (HTTP ${project.status})`);
}
if (project.body.component?.organization !== organization) {
	fail(`Project ${projectKey} does not belong to organization ${organization}`);
}
console.log(`OK: SONAR_TOKEN is valid and can read ${projectKey} in ${organization}`);
