import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';

const TOKEN = 'dummy-value-for-test';

async function preflight({ token = TOKEN, valid = true, status = 200, organization = 'hacker1db-dev' } = {}) {
	const server = createServer((req, res) => {
		const auth = req.url?.startsWith('/api/authentication/validate');
		res.writeHead(auth ? 200 : status, { 'content-type': 'application/json' });
		res.end(JSON.stringify(auth ? { valid } : { component: { organization } }));
	});
	server.listen(0, '127.0.0.1');
	await once(server, 'listening');
	const address = server.address();
	const port = address && typeof address === 'object' ? address.port : 0;
	const child = spawn(process.execPath, ['scripts/check-sonar.mjs'], {
		env: { ...process.env, SONAR_TOKEN: token, SONAR_HOST_URL: `http://127.0.0.1:${port}` }
	});
	let output = '';
	child.stdout.on('data', (d) => (output += d));
	child.stderr.on('data', (d) => (output += d));
	const [code] = await once(child, 'close');
	server.close();
	assert.ok(!output.includes(TOKEN), 'token must not be printed');
	return { code, output };
}

test('Sonar preflight passes with a valid token and matching project', async () => {
	assert.equal((await preflight()).code, 0);
});

test('Sonar preflight names each failure cause', async () => {
	/** @type {[Parameters<typeof preflight>[0], RegExp][]} */
	const cases = [
		[{ token: '' }, /secret is not set/],
		[{ valid: false }, /invalid, expired or revoked/],
		[{ status: 403 }, /cannot read project .* \(HTTP 403\)/],
		[{ organization: 'other' }, /does not belong to organization/]
	];
	for (const [options, expected] of cases) {
		const { code, output } = await preflight(options);
		assert.equal(code, 1, output);
		assert.match(output, expected);
	}
});
