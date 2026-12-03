import {
	defaultGameRegistry,
	GAME_ORDER,
	type GameId,
	type SupportedLanguage
} from '../domain/games.ts';
import type {
	BotPublicStats,
	BotCommand,
	GameCode,
	GuildDetails,
	LivestreamStatus,
	ServerConfig,
	ServerSettings,
	ServerSnapshot
} from '../types.ts';
import {
	BridgeRequestSigner,
	PrivateSecretRedactor,
	ExternalCodeNormalizer,
	defaultRequestSigner,
	defaultSecretRedactor,
	defaultExternalCodeNormalizer,
	type RawExternalCode
} from './bridgeCrypto.ts';

const DEFAULT_CODES_API_BASE = 'https://hoyo-codes.seria.moe';
const TRANSIENT_STATUS = new Set([502, 503, 504]);

export interface BotFetchOptions {
	method?: 'GET' | 'POST' | 'PUT';
	body?: unknown;
	actor?: string | null;
	signed?: boolean;
	timeoutMs?: number;
	retries?: number;
}

export interface BridgeTransport {
	fetchFromBot(endpoint: string, options?: BotFetchOptions): Promise<Response>;
	proxyJson(endpoint: string, options?: BotFetchOptions): Promise<{ status: number; data: unknown }>;
	hasBotUrl(): boolean;
	hasBotSecret(): boolean;
}

/**
 * Signed HTTP transport client connecting the SvelteKit server layer to the Discord bot API (DIP / SRP).
 */
export class BridgeHttpClient implements BridgeTransport {
	private readonly env: Record<string, string | undefined>;
	private readonly fetchFn: typeof fetch;
	private readonly signer: BridgeRequestSigner;
	private readonly redactor: PrivateSecretRedactor;

	constructor({
		env = process.env,
		fetchFn = fetch,
		signer = defaultRequestSigner,
		redactor = defaultSecretRedactor
	}: {
		env?: Record<string, string | undefined>;
		fetchFn?: typeof fetch;
		signer?: BridgeRequestSigner;
		redactor?: PrivateSecretRedactor;
	} = {}) {
		this.env = env;
		this.fetchFn = fetchFn;
		this.signer = signer;
		this.redactor = redactor;
	}

	hasBotUrl(): boolean {
		return Boolean(this.env.MAIN_BOT_API_URL?.trim());
	}

	hasBotSecret(): boolean {
		return Boolean(this.env.AUTH_BOT_SECRET?.trim());
	}

	getBaseUrl(): string {
		const raw = this.env.MAIN_BOT_API_URL?.trim();
		if (!raw) {
			throw new Error('Bot API is not configured');
		}
		return raw.replace(/\/+$/, '');
	}

	createRedactedJsonResponse(data: unknown, init?: ResponseInit): Response {
		const body = this.redactor.redact(data, this.env);
		const headers = new Headers(init?.headers);
		headers.set('Content-Type', 'application/json');
		headers.set('Cache-Control', headers.get('Cache-Control') || 'no-store');
		return new Response(body, { ...init, headers });
	}

	async fetchExternal(url: string, init?: RequestInit): Promise<Response> {
		return this.fetchFn(url, init);
	}

	async fetchFromBot(endpoint: string, options: BotFetchOptions = {}): Promise<Response> {
		const baseUrl = this.getBaseUrl();
		const normalizedPath = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
		const url = `${baseUrl}${normalizedPath}`;
		const method = options.method ?? 'GET';
		const rawBody = options.body !== undefined ? JSON.stringify(options.body) : '';
		const timeoutMs = options.timeoutMs ?? 12_000;
		const maxAttempts = method === 'GET' ? (options.retries ?? 2) : 1;

		const secret = this.env.AUTH_BOT_SECRET?.trim() || '';
		const edgeSecret = this.env.VPS_EDGE_SECRET?.trim() || null;
		let lastError: unknown = null;

		for (let attempt = 0; attempt < maxAttempts; attempt++) {
			const headers: Record<string, string> =
				options.signed !== false && secret
					? this.signer.signHeaders({
							secret,
							method,
							path: normalizedPath,
							rawBody,
							actor: options.actor ?? null,
							edgeSecret
						})
					: {
							'Content-Type': 'application/json',
							...(edgeSecret ? { 'X-Edge-Secret': edgeSecret } : {})
						};

			try {
				const response = await this.fetchFn(url, {
					method,
					headers,
					body: method === 'GET' ? undefined : rawBody,
					cache: 'no-store',
					signal: AbortSignal.timeout(timeoutMs)
				});

				if (TRANSIENT_STATUS.has(response.status) && attempt + 1 < maxAttempts) {
					await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
					continue;
				}
				return response;
			} catch (err) {
				lastError = err;
				if (attempt + 1 < maxAttempts) {
					await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
					continue;
				}
			}
		}

		throw lastError instanceof Error ? lastError : new Error('Bot API unreachable');
	}

	async proxyJson(
		endpoint: string,
		options: BotFetchOptions = {}
	): Promise<{ status: number; data: unknown }> {
		const res = await this.fetchFromBot(endpoint, options);
		const data = await res.json().catch(() => ({ error: 'Invalid bot response' }));
		return { status: res.status, data };
	}
}

/**
 * Resolves fallback code URLs and fetches active/expired redemption codes across bot & public APIs.
 */
export class PublicCodeFeedRepository {
	private readonly transport: BridgeHttpClient;
	private readonly normalizer: ExternalCodeNormalizer;
	private readonly env: Record<string, string | undefined>;
	private readonly registry = defaultGameRegistry;

	constructor({
		transport,
		normalizer = defaultExternalCodeNormalizer,
		env = process.env
	}: {
		transport: BridgeHttpClient;
		normalizer?: ExternalCodeNormalizer;
		env?: Record<string, string | undefined>;
	}) {
		this.transport = transport;
		this.normalizer = normalizer;
		this.env = env;
	}

	getPublicFallbackUrl(game: GameId): string | null {
		const globalBase = this.env.CODES_API_BASE_URL?.trim().replace(/\/+$/, '') || '';
		if (game === 'planet') {
			const explicitUrl = this.env.PETIT_PLANET_CODES_API_URL?.trim();
			if (explicitUrl) return explicitUrl;
			const slug = this.env.PETIT_PLANET_CODES_API_GAME?.trim() || 'hyg';
			const planetBase = this.env.PETIT_PLANET_CODES_API_BASE?.trim().replace(/\/+$/, '');
			if (planetBase) return `${planetBase}/codes?game=${encodeURIComponent(slug)}`;
			if (globalBase && globalBase !== DEFAULT_CODES_API_BASE) {
				return `${globalBase}/codes?game=${encodeURIComponent(slug)}`;
			}
			return null;
		}
		const base = globalBase || DEFAULT_CODES_API_BASE;
		const apiKey = this.registry.getById(game).apiKey;
		return `${base}/codes?game=${encodeURIComponent(apiKey)}`;
	}

	async fetchForGame(game: GameId): Promise<GameCode[]> {
		if (this.transport.hasBotUrl()) {
			try {
				const res = await this.transport.fetchFromBot(`/api/codes/${game}`, {
					signed: false,
					timeoutMs: 8000,
					retries: 2
				});
				if (res.ok) {
					const data = (await res.json()) as { codes?: RawExternalCode[] };
					if (Array.isArray(data.codes)) {
						return this.normalizer.normalize(data.codes, game);
					}
				}
			} catch {
				// Fall back to public code API below
			}
		}

		const fallbackUrl = this.getPublicFallbackUrl(game);
		if (!fallbackUrl) return [];

		const res = await this.transport.fetchExternal(fallbackUrl, {
			headers: { 'User-Agent': 'HoYo-Code-Sender-Dashboard/2.0' },
			signal: AbortSignal.timeout(8000)
		});
		if (!res.ok) {
			throw new Error(`Code API responded with status ${res.status}`);
		}
		const data = (await res.json()) as { codes?: RawExternalCode[] };
		if (!Array.isArray(data.codes)) {
			throw new Error('Invalid code API response');
		}
		return this.normalizer.normalize(data.codes, game);
	}

	async fetchAll(): Promise<{
		codes: GameCode[];
		source: 'bot' | 'fallback';
		fetchedAt: string;
	}> {
		if (this.transport.hasBotUrl()) {
			try {
				const res = await this.transport.fetchFromBot('/api/codes', {
					signed: false,
					timeoutMs: 8000,
					retries: 2
				});
				if (res.ok) {
					const data = (await res.json()) as {
						games?: Record<GameId, { codes?: RawExternalCode[] }>;
						fetchedAt?: string;
					};
					if (data.games) {
						const all: GameCode[] = [];
						for (const game of GAME_ORDER) {
							const rows = data.games[game]?.codes;
							if (Array.isArray(rows)) {
								all.push(...this.normalizer.normalize(rows, game));
							}
						}
						if (all.length > 0) {
							return {
								codes: all,
								source: 'bot',
								fetchedAt: data.fetchedAt || new Date().toISOString()
							};
						}
					}
				}
			} catch {
				// Fall back to per-game endpoints below
			}
		}

		const results = await Promise.allSettled(GAME_ORDER.map((game) => this.fetchForGame(game)));
		const codes: GameCode[] = [];
		for (const result of results) {
			if (result.status === 'fulfilled') codes.push(...result.value);
		}

		return {
			codes,
			source: 'fallback',
			fetchedAt: new Date().toISOString()
		};
	}
}

/**
 * Fetches live bot cluster stats, slash command schemas, livestream trackers, and joined guilds.
 */
export class BotTelemetryRepository {
	private readonly transport: BridgeTransport;

	constructor(transport: BridgeTransport) {
		this.transport = transport;
	}

	async fetchStats(): Promise<BotPublicStats | null> {
		if (!this.transport.hasBotUrl() || !this.transport.hasBotSecret()) return null;
		try {
			const res = await this.transport.fetchFromBot('/api/bot/stats', { timeoutMs: 7000, retries: 2 });
			if (!res.ok) return null;
			const raw = (await res.json()) as Record<string, unknown>;
			const botUser = raw.botUser as Record<string, unknown> | undefined;
			const guildCount = Number(raw.guildCount || raw.servers || 0);
			return {
				guildCount,
				servers: guildCount,
				userCount: Number(raw.userCount || 0),
				channelCount: Number(raw.channelCount || 0),
				shardCount: Number(raw.shardCount || 1),
				ping: Number(raw.ping ?? -1),
				uptime: Number(raw.uptime || 0),
				status: Number(raw.status ?? 0),
				version: typeof raw.version === 'string' ? raw.version : '2.0.0',
				botUser: botUser
					? {
							username: String(botUser.username || 'HoYo Code Sender'),
							id: String(botUser.id || ''),
							avatar: typeof botUser.avatar === 'string' ? botUser.avatar : null
						}
					: null
			};
		} catch {
			return null;
		}
	}

	async fetchCommands(): Promise<BotCommand[]> {
		if (!this.transport.hasBotUrl() || !this.transport.hasBotSecret()) return [];
		try {
			const res = await this.transport.fetchFromBot('/api/bot/commands', { timeoutMs: 7000, retries: 2 });
			if (!res.ok) return [];
			const raw = (await res.json()) as { commands?: BotCommand[] };
			return Array.isArray(raw.commands) ? raw.commands : [];
		} catch {
			return [];
		}
	}

	async fetchLivestreams(): Promise<LivestreamStatus[]> {
		if (!this.transport.hasBotUrl()) return [];
		try {
			const res = await this.transport.fetchFromBot('/api/livestreams', {
				signed: false,
				timeoutMs: 6000,
				retries: 1
			});
			if (!res.ok) return [];
			const data = (await res.json()) as { livestreams?: LivestreamStatus[] };
			return Array.isArray(data.livestreams) ? data.livestreams : [];
		} catch {
			return [];
		}
	}

	async fetchGuildMap(
		actor?: string | null
	): Promise<Map<string, { memberCount?: number; joinedAt?: string | null }>> {
		const map = new Map<string, { memberCount?: number; joinedAt?: string | null }>();
		if (!this.transport.hasBotUrl() || !this.transport.hasBotSecret()) return map;
		try {
			const res = await this.transport.fetchFromBot('/api/bot/guilds', { actor, timeoutMs: 8000, retries: 2 });
			if (!res.ok) return map;
			const raw = (await res.json()) as {
				guilds?: Array<{ id: string; memberCount?: number; joinedAt?: string | null }>;
			};
			for (const g of raw.guilds || []) {
				if (g?.id) {
					map.set(g.id, {
						memberCount: typeof g.memberCount === 'number' ? g.memberCount : undefined,
						joinedAt: typeof g.joinedAt === 'string' ? g.joinedAt : null
					});
				}
			}
			return map;
		} catch {
			return map;
		}
	}

	async fetchGuildIds(actor?: string | null): Promise<Set<string>> {
		const map = await this.fetchGuildMap(actor);
		return new Set(map.keys());
	}
}

/**
 * Normalizes raw server configuration, settings, and language payloads from legacy/current bot APIs.
 */
export class GuildSnapshotNormalizer {
	static normalizeConfig(serverId: string, raw: Record<string, unknown> | null): ServerConfig {
		const threads = (raw?.forumThreads as Record<string, unknown> | undefined) || {};
		return {
			guildId: typeof raw?.guildId === 'string' ? raw.guildId : serverId,
			genshinRole: typeof raw?.genshinRole === 'string' ? raw.genshinRole : null,
			hsrRole: typeof raw?.hsrRole === 'string' ? raw.hsrRole : null,
			zzzRole: typeof raw?.zzzRole === 'string' ? raw.zzzRole : null,
			planetRole: typeof raw?.planetRole === 'string' ? raw.planetRole : null,
			channel: typeof raw?.channel === 'string' ? raw.channel : null,
			livestreamChannel: typeof raw?.livestreamChannel === 'string' ? raw.livestreamChannel : null,
			forumThreads: {
				genshin: typeof threads.genshin === 'string' ? threads.genshin : null,
				hsr: typeof threads.hsr === 'string' ? threads.hsr : null,
				zzz: typeof threads.zzz === 'string' ? threads.zzz : null,
				planet: typeof threads.planet === 'string' ? threads.planet : null
			}
		};
	}

	static normalizeSettings(serverId: string, raw: Record<string, unknown> | null): ServerSettings {
		const autoOpts = (raw?.autoSendOptions as Record<string, unknown> | undefined) || {};
		const fav = (raw?.favoriteGames as Record<string, unknown> | undefined) || {};
		const favGames = (fav.games as Record<string, unknown> | undefined) || {};
		return {
			guildId: typeof raw?.guildId === 'string' ? raw.guildId : serverId,
			autoSendEnabled: raw?.autoSendEnabled !== false,
			autoSendOptions: {
				channel: autoOpts.channel !== false,
				threads: autoOpts.threads !== false
			},
			livestreamAnnouncementsEnabled: raw?.livestreamAnnouncementsEnabled !== false,
			favoriteGames: {
				enabled: Boolean(fav.enabled),
				games: {
					genshin: favGames.genshin !== false,
					hkrpg: favGames.hkrpg !== false,
					nap: favGames.nap !== false,
					hyg: favGames.hyg === true
				}
			}
		};
	}

	static normalizeLanguage(rawLang: Record<string, unknown> | null): SupportedLanguage {
		const langVal = rawLang?.language;
		return langVal === 'jp' || langVal === 'vi' || langVal === 'en' ? langVal : 'en';
	}
}

/**
 * Manages server snapshot mutations, diagnostics, manual code broadcasts, and configuration resets.
 */
export class GuildAdminRepository {
	private readonly transport: BridgeTransport;

	constructor(transport: BridgeTransport) {
		this.transport = transport;
	}

	async fetchSnapshot(
		serverId: string,
		actor?: string | null
	): Promise<{ status: number; data: ServerSnapshot | { error: string } }> {
		const res = await this.transport.fetchFromBot(`/api/server/${serverId}/snapshot`, {
			method: 'GET',
			actor,
			timeoutMs: 10_000,
			retries: 2
		});

		if (res.status !== 404) {
			const data = (await res.json().catch(() => ({ error: 'Invalid bot response' }))) as
				| ServerSnapshot
				| { error: string };
			return { status: res.status, data };
		}

		const [guildRes, configRes, settingsRes, langRes] = await Promise.all([
			this.transport.fetchFromBot(`/api/bot/guild/${serverId}`, { actor, timeoutMs: 8000, retries: 2 }),
			this.transport.fetchFromBot(`/api/server/${serverId}/config`, { actor, timeoutMs: 8000, retries: 2 }),
			this.transport.fetchFromBot(`/api/server/${serverId}/settings`, { actor, timeoutMs: 8000, retries: 2 }),
			this.transport.fetchFromBot(`/api/server/${serverId}/language`, { actor, timeoutMs: 8000, retries: 2 })
		]);

		if (!guildRes.ok) {
			const err = (await guildRes.json().catch(() => ({ error: 'Server not found' }))) as {
				error?: string;
			};
			return { status: guildRes.status, data: { error: err.error || 'Server not found' } };
		}

		const rawGuild = (await guildRes.json()) as GuildDetails;
		const guild: GuildDetails = { ...rawGuild, threads: Array.isArray(rawGuild.threads) ? rawGuild.threads : [] };
		const rawConfig = configRes.ok ? ((await configRes.json()) as Record<string, unknown>) : null;
		const rawSettings = settingsRes.ok ? ((await settingsRes.json()) as Record<string, unknown>) : null;
		const rawLang = langRes.ok ? ((await langRes.json()) as Record<string, unknown>) : null;

		return {
			status: 200,
			data: {
				guild,
				config: GuildSnapshotNormalizer.normalizeConfig(serverId, rawConfig),
				settings: GuildSnapshotNormalizer.normalizeSettings(serverId, rawSettings),
				language: GuildSnapshotNormalizer.normalizeLanguage(rawLang),
				fetchedAt: new Date().toISOString()
			}
		};
	}

	async saveSnapshot(
		serverId: string,
		payload: { config?: unknown; settings?: unknown; language?: string },
		actor?: string | null
	): Promise<{ status: number; data: ServerSnapshot | { error: string } }> {
		const res = await this.transport.fetchFromBot(`/api/server/${serverId}/snapshot`, {
			method: 'PUT',
			body: payload,
			actor,
			timeoutMs: 12_000,
			retries: 1
		});

		if (res.status !== 404) {
			const data = (await res.json().catch(() => ({ error: 'Invalid bot response' }))) as
				| ServerSnapshot
				| { error: string };
			return { status: res.status, data };
		}

		const legacySteps: Array<[boolean, string, unknown, string]> = [
			[payload.config !== undefined, 'config', payload.config, 'Failed to update config'],
			[payload.settings !== undefined, 'settings', payload.settings, 'Failed to update settings'],
			[payload.language !== undefined, 'language', { language: payload.language }, 'Failed to update language']
		];

		for (const [shouldUpdate, endpoint, body, errMsg] of legacySteps) {
			if (!shouldUpdate) continue;
			const r = await this.transport.fetchFromBot(`/api/server/${serverId}/${endpoint}`, {
				method: 'PUT',
				body,
				actor
			});
			if (!r.ok) {
				const e = (await r.json().catch(() => ({ error: errMsg }))) as { error: string };
				return { status: r.status, data: e };
			}
		}

		return this.fetchSnapshot(serverId, actor);
	}

	async triggerAction(
		serverId: string,
		action: 'test' | 'check-channels' | 'post-code' | 'reset',
		body: unknown,
		actor: string | null | undefined,
		fallbackError: string
	): Promise<{ status: number; data: Record<string, unknown> }> {
		const res = await this.transport.fetchFromBot(`/api/server/${serverId}/${action}`, {
			method: 'POST',
			body,
			actor,
			timeoutMs: 12_000,
			retries: 1
		});
		const data = (await res.json().catch(() => ({ error: fallbackError }))) as Record<string, unknown>;
		return { status: res.status, data };
	}
}

export const defaultBridgeClient = new BridgeHttpClient();
export const defaultCodeFeedRepository = new PublicCodeFeedRepository({ transport: defaultBridgeClient });
export const defaultBotTelemetryRepository = new BotTelemetryRepository(defaultBridgeClient);
export const defaultGuildAdminRepository = new GuildAdminRepository(defaultBridgeClient);

export function createRedactedJsonResponse(data: unknown, init?: ResponseInit): Response {
	return defaultBridgeClient.createRedactedJsonResponse(data, init);
}

export async function fetchFromBot(endpoint: string, options: BotFetchOptions = {}): Promise<Response> {
	return defaultBridgeClient.fetchFromBot(endpoint, options);
}

export async function proxyBotJson(
	endpoint: string,
	options: BotFetchOptions = {}
): Promise<{ status: number; data: unknown }> {
	return defaultBridgeClient.proxyJson(endpoint, options);
}

export async function fetchCodesForGame(game: GameId): Promise<GameCode[]> {
	return defaultCodeFeedRepository.fetchForGame(game);
}

export async function fetchAllCodes() {
	return defaultCodeFeedRepository.fetchAll();
}

export async function fetchBotStats() {
	return defaultBotTelemetryRepository.fetchStats();
}

export async function fetchBotCommands() {
	return defaultBotTelemetryRepository.fetchCommands();
}

export async function fetchLivestreams() {
	return defaultBotTelemetryRepository.fetchLivestreams();
}

export async function fetchBotGuildMap(actor?: string | null) {
	return defaultBotTelemetryRepository.fetchGuildMap(actor);
}

export async function fetchBotGuildIds(actor?: string | null) {
	return defaultBotTelemetryRepository.fetchGuildIds(actor);
}

export async function fetchServerSnapshot(serverId: string, actor?: string | null) {
	return defaultGuildAdminRepository.fetchSnapshot(serverId, actor);
}

export async function saveServerSnapshot(
	serverId: string,
	payload: { config?: unknown; settings?: unknown; language?: string },
	actor?: string | null
) {
	return defaultGuildAdminRepository.saveSnapshot(serverId, payload, actor);
}

export async function triggerServerTest(
	serverId: string,
	actor?: string | null,
	game?: GameId | null
) {
	return defaultGuildAdminRepository.triggerAction(
		serverId,
		'test',
		game ? { game } : {},
		actor,
		'Failed to send test notification'
	);
}

export async function triggerServerCheckChannels(serverId: string, actor?: string | null) {
	return defaultGuildAdminRepository.triggerAction(
		serverId,
		'check-channels',
		{},
		actor,
		'Failed to check server channels'
	);
}

export async function triggerServerPostCode(
	serverId: string,
	payload: {
		game: GameId;
		codes: string[];
		message?: string;
		mentionRole?: boolean;
		target?: 'auto' | 'channel' | 'livestream' | 'thread';
	},
	actor?: string | null
) {
	return defaultGuildAdminRepository.triggerAction(
		serverId,
		'post-code',
		payload,
		actor,
		'Failed to post codes'
	);
}

export async function triggerServerReset(serverId: string, actor?: string | null) {
	return defaultGuildAdminRepository.triggerAction(
		serverId,
		'reset',
		{},
		actor,
		'Failed to reset server configuration'
	);
}
