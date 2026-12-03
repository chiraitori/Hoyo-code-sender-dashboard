import type {
	ChannelCheckResult,
	GameId,
	ServerConfig,
	ServerSettings,
	ServerSnapshot,
	SupportedLanguage
} from '#lib/types.ts';

export type ClientFetch = typeof fetch;

export interface ApiActionResult<T> {
	ok: boolean;
	data: T & { error?: string; message?: string };
}

/**
 * Typed client-side API gateway for server configuration and actions (SRP / DIP).
 */
export class GuildApiClient {
	private readonly fetchFn: ClientFetch;

	constructor(fetchFn: ClientFetch = (...args) => globalThis.fetch(...args)) {
		this.fetchFn = fetchFn;
	}

	async saveSnapshot(
		guildId: string,
		payload: {
			config: Pick<
				ServerConfig,
				| 'channel'
				| 'livestreamChannel'
				| 'genshinRole'
				| 'hsrRole'
				| 'zzzRole'
				| 'planetRole'
				| 'forumThreads'
			>;
			settings: Pick<
				ServerSettings,
				'autoSendEnabled' | 'autoSendOptions' | 'livestreamAnnouncementsEnabled' | 'favoriteGames'
			>;
			language: SupportedLanguage;
		}
	): Promise<ApiActionResult<Partial<ServerSnapshot>>> {
		const res = await this.fetchFn(`/api/server/${guildId}/snapshot`, {
			method: 'PUT',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		const data = (await res.json()) as Partial<ServerSnapshot> & { error?: string; message?: string };
		return { ok: res.ok, data };
	}

	async sendTest(guildId: string, game?: GameId): Promise<ApiActionResult<{ message?: string }>> {
		const res = await this.fetchFn(`/api/server/${guildId}/test`, {
			method: 'POST',
			headers: game ? { 'Content-Type': 'application/json' } : undefined,
			body: game ? JSON.stringify({ game }) : undefined
		});
		const data = (await res.json()) as { message?: string; error?: string };
		return { ok: res.ok, data };
	}

	async checkChannels(guildId: string): Promise<ApiActionResult<Partial<ChannelCheckResult>>> {
		const res = await this.fetchFn(`/api/server/${guildId}/check-channels`, { method: 'POST' });
		const data = (await res.json()) as Partial<ChannelCheckResult> & { error?: string; message?: string };
		return { ok: res.ok, data };
	}

	async postCode(
		guildId: string,
		payload: {
			game: GameId;
			codes: string[];
			message: string;
			mentionRole: boolean;
			target: 'auto' | 'channel' | 'livestream' | 'thread';
		}
	): Promise<ApiActionResult<{ message?: string }>> {
		const res = await this.fetchFn(`/api/server/${guildId}/post-code`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify(payload)
		});
		const data = (await res.json()) as { message?: string; error?: string };
		return { ok: res.ok, data };
	}

	async resetServer(guildId: string): Promise<ApiActionResult<{ message?: string }>> {
		const res = await this.fetchFn(`/api/server/${guildId}/reset`, { method: 'POST' });
		const data = (await res.json()) as { message?: string; error?: string };
		return { ok: res.ok, data };
	}
}
