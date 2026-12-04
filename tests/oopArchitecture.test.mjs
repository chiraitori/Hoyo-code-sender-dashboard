import test from 'node:test';
import assert from 'node:assert/strict';

import {
	GameRegistry,
	TelemetryFormatter,
	defaultGameRegistry,
	buildRedeemUrl
} from '../src/lib/types.ts';
import {
	BridgeHttpClient,
	GuildSnapshotNormalizer,
	PublicCodeFeedRepository
} from '../src/lib/server/botBridge.ts';
import { DiscordOAuthService } from '../src/lib/server/discordAuth.ts';
import { GuildApiController } from '../src/lib/server/routeHandler.ts';
import { GuildApiClient } from '../src/lib/client/GuildApiClient.ts';

test('GameRegistry & WebGameProfile distinguish web redeem links vs in-game portal URLs', () => {
	assert.equal(defaultGameRegistry instanceof GameRegistry, true);
	assert.equal(defaultGameRegistry.parseGameParam('ptpl'), 'planet');
	assert.equal(defaultGameRegistry.parseGameParam('nap'), 'zzz');
	assert.equal(defaultGameRegistry.parseGameParam('unknown'), 'all');

	assert.equal(
		buildRedeemUrl('zzz', 'ZENLESSGIFT'),
		'https://zenless.hoyoverse.com/redemption?code=ZENLESSGIFT'
	);
	assert.equal(
		buildRedeemUrl('planet', 'PLANET123'),
		'https://planet.hoyoverse.com/en-us/redeem?code=PLANET123'
	);
	assert.equal(defaultGameRegistry.getById('planet').inGameRedeem, false);
	assert.equal(defaultGameRegistry.getById('planet').optInWhenFiltered, true);
});

test('TelemetryFormatter formats rewards, versions, uptime, and livestream badges consistently', () => {
	assert.equal(
		TelemetryFormatter.formatRewardsText('Polychrome*60; Denny*5000'),
		'Polychrome ×60 · Denny ×5000'
	);
	assert.equal(
		TelemetryFormatter.formatRewardsText('30,000 Denny, 300 Polychrome, 3 Senior Investigator Log'),
		'Denny ×30,000 · Polychrome ×300 · Senior Investigator Log ×3'
	);
	assert.equal(TelemetryFormatter.formatVersionTag('2.7'), 'v2.7');
	assert.equal(TelemetryFormatter.formatVersionTag('V5.6'), 'V5.6');
	assert.equal(TelemetryFormatter.formatUptime(90000), '1d 1h');
	assert.equal(
		TelemetryFormatter.formatStreamBadge({
			version: '1.0',
			streamTime: 0,
			disabled: false,
			found: true,
			distributed: false
		}),
		'v1.0 ready'
	);
	assert.equal(
		TelemetryFormatter.formatStreamBadge({
			version: '1.0',
			streamTime: 1000 + 3 * 3600,
			disabled: false,
			found: false,
			distributed: false
		}, 1000 * 1000),
		'v1.0 in 3h'
	);
	assert.equal(
		TelemetryFormatter.formatStreamBadge({
			version: '1.0',
			streamTime: 500,
			disabled: false,
			found: false,
			distributed: false
		}, 1000 * 1000),
		'v1.0 tracked'
	);
});

test('BridgeHttpClient signs requests, retries transient GET 502s, and redacts private env secrets', async () => {
	let calls = 0;
	const seenHeaders = [];

	const client = new BridgeHttpClient({
		env: {
			MAIN_BOT_API_URL: 'https://bot.private.internal:8443/',
			AUTH_BOT_SECRET: 'super-secret-bot-key-0123456789abcdef',
			VPS_EDGE_SECRET: 'edge-token-xyz'
		},
		fetchFn: async (_url, init) => {
			calls += 1;
			seenHeaders.push(init.headers);
			if (calls === 1) {
				return new Response(JSON.stringify({ error: 'bad gateway' }), { status: 502 });
			}
			return new Response(JSON.stringify({ ok: true }), { status: 200 });
		}
	});

	const res = await client.fetchFromBot('/api/bot/stats', { retries: 2 });
	assert.equal(res.status, 200);
	assert.equal(calls, 2);
	assert.equal(seenHeaders[0]['X-Edge-Secret'], 'edge-token-xyz');
	assert.match(seenHeaders[0]['X-Dashboard-Signature'], /^v1=[a-f0-9]{64}$/);
	assert.ok(seenHeaders[0]['X-Dashboard-Timestamp']);
	assert.ok(seenHeaders[0]['X-Dashboard-Nonce']);

	const redactedResponse = client.createRedactedJsonResponse(
		{ message: 'Failed calling https://bot.private.internal:8443/api with super-secret-bot-key-0123456789abcdef' },
		{ status: 502 }
	);
	const text = await redactedResponse.text();
	assert.equal(text.includes('bot.private.internal'), false);
	assert.equal(text.includes('super-secret-bot-key-0123456789abcdef'), false);
});

test('PublicCodeFeedRepository uses PETIT_PLANET_CODES_API_URL fallback and normalizes planet codes', async () => {
	const transport = new BridgeHttpClient({
		env: {},
		fetchFn: async (url) => {
			assert.equal(url, 'https://codes.example/codes?game=hyg');
			return new Response(
				JSON.stringify({
					codes: [{ code: 'PLANET2026', rewards: '100 Starlight', status: 'active' }]
				}),
				{ status: 200 }
			);
		}
	});

	const repo = new PublicCodeFeedRepository({
		transport,
		env: {
			PETIT_PLANET_CODES_API_URL: 'https://codes.example/codes?game=hyg'
		}
	});

	const codes = await repo.fetchForGame('planet');
	assert.equal(codes.length, 1);
	assert.equal(codes[0].code, 'PLANET2026');
	assert.equal(codes[0].game, 'planet');
	assert.equal(codes[0].redeemUrl, 'https://planet.hoyoverse.com/en-us/redeem?code=PLANET2026');
});

test('GuildSnapshotNormalizer preserves Petit Planet opt-in default (false) and explicit true', () => {
	const defaults = GuildSnapshotNormalizer.normalizeSettings('g1', null);
	assert.equal(defaults.favoriteGames.games.genshin, true);
	assert.equal(defaults.favoriteGames.games.hyg, false);

	const enabled = GuildSnapshotNormalizer.normalizeSettings('g1', {
		favoriteGames: { enabled: true, games: { hyg: true } }
	});
	assert.equal(enabled.favoriteGames.games.hyg, true);
	assert.equal(GuildSnapshotNormalizer.normalizeLanguage({ language: 'vi' }), 'vi');
	assert.equal(GuildSnapshotNormalizer.normalizeLanguage({ language: 'xx' }), 'en');
});

test('DiscordOAuthService evaluates guild manage permissions accurately', () => {
	const oauth = new DiscordOAuthService({ env: { DISCORD_CLIENT_ID: '123456789' } });
	assert.match(oauth.buildBotInviteUrl('123456789012345678'), /guild_id=123456789012345678/);
	assert.equal(
		oauth.canManageGuild({ id: '1', name: 'A', icon: null, owner: false, permissions: '32' }),
		true
	);
	assert.equal(
		oauth.canManageGuild({ id: '2', name: 'B', icon: null, owner: false, permissions: '0' }),
		false
	);
});

test('GuildApiController parses JSON safely and surfaces structured 400 errors on malformed JSON', async () => {
	const validReq = new Request('https://dash.example/api', {
		method: 'PUT',
		body: JSON.stringify({ language: 'vi' })
	});
	const parsed = await GuildApiController.parseJsonBody(validReq);
	assert.deepEqual(parsed, { language: 'vi' });

	const badReq = new Request('https://dash.example/api', {
		method: 'PUT',
		body: '{bad-json'
	});
	await assert.rejects(
		() => GuildApiController.parseJsonBody(badReq),
		(err) => err instanceof Response && err.status === 400
	);
});

test('GuildApiClient dispatches typed requests to the expected guild endpoints', async () => {
	const requests = [];
	const api = new GuildApiClient(async (url, init) => {
		requests.push({ url: String(url), method: init?.method, body: init?.body });
		return new Response(JSON.stringify({ message: 'ok' }), { status: 200 });
	});

	await api.checkChannels('123456789012345678');
	await api.postCode('123456789012345678', {
		game: 'planet',
		codes: ['PP123'],
		message: 'New code',
		mentionRole: true,
		target: 'auto'
	});
	await api.resetServer('123456789012345678');

	assert.deepEqual(
		requests.map((r) => [r.method, r.url]),
		[
			['POST', '/api/server/123456789012345678/check-channels'],
			['POST', '/api/server/123456789012345678/post-code'],
			['POST', '/api/server/123456789012345678/reset']
		]
	);
});
