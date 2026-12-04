import {
	GAME_META,
	GAME_ORDER,
	type ChannelCheckResult,
	type GameCode,
	type GameId,
	type GuildDetails,
	type ServerConfig,
	type ServerSettings,
	type ServerSnapshot,
	type SupportedLanguage
} from '#lib/types.ts';
import { GuildApiClient } from './GuildApiClient.ts';

export type WorkspaceTab = 'channels' | 'roles' | 'postcode' | 'diagnostics';
export type PostTarget = 'auto' | 'channel' | 'livestream' | 'thread';

/**
 * Observable Svelte 5 runes controller managing server workspace state and mutations (SRP / DIP).
 */
export class ServerWorkspaceStore {
	private readonly api: GuildApiClient;
	private baselineSnapshot: ServerSnapshot;

	guild = $state<GuildDetails>() as GuildDetails;
	config = $state<ServerConfig>() as ServerConfig;
	settings = $state<ServerSettings>() as ServerSettings;
	language = $state<SupportedLanguage>('en');
	activeCodes = $state<GameCode[]>([]);

	previewGame = $state<GameId>('zzz');
	activeTab = $state<WorkspaceTab>('channels');
	dirty = $state(false);
	saving = $state(false);
	testing = $state(false);
	resetting = $state(false);
	confirmReset = $state(false);
	statusBanner = $state<{ tone: 'ok' | 'err'; text: string } | null>(null);

	channelFilter = $state('');
	roleFilter = $state('');
	checkingChannels = $state(false);
	checkResult = $state<ChannelCheckResult | null>(null);

	postGame = $state<GameId>('zzz');
	postCode1 = $state('');
	postCode2 = $state('');
	postCode3 = $state('');
	postMessage = $state('');
	postMentionRole = $state(true);
	postTarget = $state<PostTarget>('auto');
	postingCode = $state(false);
	copiedCmds = $state(false);

	readonly filteredChannels = $derived.by(() => {
		const q = this.channelFilter.trim().toLowerCase();
		if (!q) return this.guild.channels;
		return this.guild.channels.filter((ch) => ch.name.toLowerCase().includes(q));
	});

	readonly filteredRoles = $derived.by(() => {
		const q = this.roleFilter.trim().toLowerCase();
		if (!q) return this.guild.roles;
		return this.guild.roles.filter((r) => r.name.toLowerCase().includes(q));
	});

	readonly mainChannelObj = $derived(
		this.guild.channels.find((c) => c.id === this.config.channel) ?? null
	);

	readonly hasAnyDestination = $derived(
		Boolean(this.config.channel) ||
			GAME_ORDER.some((game) => Boolean(this.config.forumThreads?.[game]))
	);

	readonly quickFillCodes = $derived(
		this.activeCodes.filter((c) => c.game === this.postGame).slice(0, 6)
	);

	readonly selectedRoleSummary = $derived.by(() =>
		GAME_ORDER.map((game) => {
			const meta = GAME_META[game];
			const roleId = this.config[meta.roleField];
			const role = roleId ? (this.guild.roles.find((r) => r.id === roleId) ?? null) : null;
			return { game: meta.short, id: roleId, role };
		})
	);

	readonly readinessChecks = $derived.by(() => {
		const configuredRoles = GAME_ORDER.map((g) => this.config[GAME_META[g].roleField]).filter(Boolean).length;
		const configuredThreads = GAME_ORDER.map((g) => this.config.forumThreads?.[g]).filter(Boolean).length;
		const totalGames = GAME_ORDER.length;

		return [
			{
				label: 'Main channel',
				ok: Boolean(this.config.channel && this.mainChannelObj),
				detail: this.mainChannelObj
					? `#${this.mainChannelObj.name}`
					: this.config.channel
						? 'Saved channel is inaccessible'
						: 'Not selected'
			},
			{
				label: 'Embed permissions',
				ok: Boolean(this.mainChannelObj && this.mainChannelObj.canEmbed !== false),
				detail: !this.mainChannelObj
					? 'Pick main channel first'
					: this.mainChannelObj.canEmbed === false
						? 'Missing Embed Links permission'
						: 'Embed Links granted'
			},
			{
				label: 'Auto-send delivery',
				ok: this.settings.autoSendEnabled,
				detail: this.settings.autoSendEnabled ? 'Enabled' : 'Paused'
			},
			{
				label: 'Role pings',
				ok: configuredRoles > 0,
				detail: configuredRoles > 0 ? `${configuredRoles}/${totalGames} games configured` : 'Optional (none set)'
			},
			{
				label: 'Forum threads',
				ok: configuredThreads > 0,
				detail:
					configuredThreads > 0
						? `${configuredThreads}/${totalGames} games mapped`
						: this.guild.threads.length > 0
							? 'Using main channel'
							: 'No active threads found'
			}
		];
	});

	readonly slashCommandSheet = $derived.by(() => {
		const lines: string[] = [];
		lines.push(this.mainChannelObj ? `/setup channel:#${this.mainChannelObj.name}` : '/setup channel:#codes');
		const planetRoleObj = this.config.planetRole
			? this.guild.roles.find((r) => r.id === this.config.planetRole)
			: null;
		const planetThreadObj = this.config.forumThreads?.planet
			? this.guild.threads.find((t) => t.id === this.config.forumThreads.planet)
			: null;
		if (planetRoleObj || planetThreadObj || this.settings.favoriteGames.games.hyg) {
			const parts = ['/setupgame game:Petit Planet'];
			if (planetRoleObj) parts.push(`role:@${planetRoleObj.name}`);
			if (planetThreadObj) parts.push(`thread:#${planetThreadObj.name}`);
			lines.push(parts.join(' '));
		}
		const liveCh = this.guild.channels.find((c) => c.id === this.config.livestreamChannel);
		if (liveCh) lines.push(`/livestreamcodesetup channel:#${liveCh.name}`);
		lines.push(`/setlang language:${this.language}`);
		lines.push(`/toggleautosend enabled:${this.settings.autoSendEnabled}`);
		return lines.join('\n');
	});

	constructor(snapshot: ServerSnapshot, activeCodes: GameCode[], api = new GuildApiClient()) {
		this.api = api;
		this.baselineSnapshot = snapshot;
		this.activeCodes = activeCodes;
		this.applySnapshot(snapshot);
	}

	syncFromData(snapshot: ServerSnapshot, activeCodes: GameCode[]): void {
		this.baselineSnapshot = snapshot;
		this.activeCodes = activeCodes;
		this.applySnapshot(snapshot);
	}

	private applySnapshot(snapshot: ServerSnapshot): void {
		this.guild = structuredClone(snapshot.guild);
		this.config = structuredClone(snapshot.config);
		this.settings = structuredClone(snapshot.settings);
		this.language = snapshot.language;
		this.dirty = false;
	}

	markDirty(): void {
		this.dirty = true;
		this.statusBanner = null;
	}

	discardChanges(): void {
		this.applySnapshot(this.baselineSnapshot);
		this.statusBanner = { tone: 'ok', text: 'Reverted unsaved changes.' };
	}

	setSelect(
		field: 'channel' | 'livestreamChannel' | 'genshinRole' | 'hsrRole' | 'zzzRole' | 'planetRole',
		value: string
	): void {
		this.config[field] = value || null;
		this.markDirty();
	}

	setThread(game: GameId, value: string): void {
		if (!this.config.forumThreads) {
			this.config.forumThreads = { genshin: null, hsr: null, zzz: null, planet: null };
		}
		this.config.forumThreads[game] = value || null;
		this.markDirty();
	}

	setLanguage(lang: SupportedLanguage): void {
		this.language = lang;
		this.markDirty();
	}

	toggleFavoriteGame(game: GameId): void {
		const dbKey = GAME_META[game].dbKey;
		this.settings.favoriteGames.enabled = true;
		this.settings.favoriteGames.games[dbKey] = !this.settings.favoriteGames.games[dbKey];
		this.previewGame = game;
		this.markDirty();
	}

	async saveAll(): Promise<void> {
		this.saving = true;
		this.statusBanner = null;
		try {
			const res = await this.api.saveSnapshot(this.guild.id, {
				config: {
					channel: this.config.channel,
					livestreamChannel: this.config.livestreamChannel,
					genshinRole: this.config.genshinRole,
					hsrRole: this.config.hsrRole,
					zzzRole: this.config.zzzRole,
					planetRole: this.config.planetRole,
					forumThreads: this.config.forumThreads
				},
				settings: {
					autoSendEnabled: this.settings.autoSendEnabled,
					autoSendOptions: this.settings.autoSendOptions,
					livestreamAnnouncementsEnabled: this.settings.livestreamAnnouncementsEnabled,
					favoriteGames: this.settings.favoriteGames
				},
				language: this.language
			});

			const body = res.data;
			if (!res.ok || !body.guild || !body.config || !body.settings || !body.language) {
				this.statusBanner = {
					tone: 'err',
					text: body.error || 'Could not save settings.'
				};
				return;
			}
			const nextSnapshot: ServerSnapshot = {
				guild: body.guild,
				config: body.config,
				settings: body.settings,
				language: body.language,
				fetchedAt: body.fetchedAt || new Date().toISOString()
			};
			this.baselineSnapshot = nextSnapshot;
			this.applySnapshot(nextSnapshot);
			this.statusBanner = { tone: 'ok', text: `Saved settings for ${this.guild.name}.` };
		} catch {
			this.statusBanner = { tone: 'err', text: 'Could not save changes. Please try again.' };
		} finally {
			this.saving = false;
		}
	}

	async sendTest(game?: GameId): Promise<void> {
		this.testing = true;
		this.statusBanner = null;
		try {
			const res = await this.api.sendTest(this.guild.id, game);
			this.statusBanner = res.ok
				? { tone: 'ok', text: res.data.message || 'Test message sent.' }
				: { tone: 'err', text: res.data.error || 'Could not send test message.' };
		} catch {
			this.statusBanner = { tone: 'err', text: 'Could not send test message. Please try again.' };
		} finally {
			this.testing = false;
		}
	}

	async runChannelCheck(): Promise<void> {
		this.checkingChannels = true;
		this.statusBanner = null;
		try {
			const res = await this.api.checkChannels(this.guild.id);
			if (!res.ok) {
				this.statusBanner = { tone: 'err', text: res.data.error || 'Could not check server channels.' };
				return;
			}
			const checked = res.data as ChannelCheckResult;
			this.checkResult = checked;
			this.statusBanner = checked.valid
				? { tone: 'ok', text: 'Channel verification passed. Bot can post and embed links.' }
				: { tone: 'err', text: checked.error || 'Channel check reported a configuration issue.' };
		} catch {
			this.statusBanner = { tone: 'err', text: 'Could not verify channels right now.' };
		} finally {
			this.checkingChannels = false;
		}
	}

	fillCodeSlot(code: string): void {
		const upper = code.toUpperCase();
		if (this.postCode1 === upper || this.postCode2 === upper || this.postCode3 === upper) return;
		if (!this.postCode1.trim()) this.postCode1 = upper;
		else if (!this.postCode2.trim()) this.postCode2 = upper;
		else this.postCode3 = upper;
	}

	async submitPostCode(e: SubmitEvent): Promise<void> {
		e.preventDefault();
		const codes = [this.postCode1, this.postCode2, this.postCode3]
			.map((c) => c.trim().toUpperCase())
			.filter(Boolean);
		if (codes.length === 0) {
			this.statusBanner = { tone: 'err', text: 'Enter at least one redemption code to post.' };
			return;
		}

		this.postingCode = true;
		this.statusBanner = null;
		try {
			const res = await this.api.postCode(this.guild.id, {
				game: this.postGame,
				codes,
				message: this.postMessage.trim(),
				mentionRole: this.postMentionRole,
				target: this.postTarget
			});
			if (!res.ok) {
				this.statusBanner = { tone: 'err', text: res.data.error || 'Failed to post codes to Discord.' };
				return;
			}
			this.statusBanner = { tone: 'ok', text: res.data.message || 'Codes posted to Discord.' };
			this.postCode1 = '';
			this.postCode2 = '';
			this.postCode3 = '';
			this.postMessage = '';
		} catch {
			this.statusBanner = { tone: 'err', text: 'Network error while posting codes.' };
		} finally {
			this.postingCode = false;
		}
	}

	async resetServer(): Promise<void> {
		this.resetting = true;
		this.statusBanner = null;
		try {
			const res = await this.api.resetServer(this.guild.id);
			if (!res.ok) {
				this.statusBanner = { tone: 'err', text: res.data.error || 'Could not reset settings.' };
				return;
			}
			const emptySnapshot: ServerSnapshot = {
				guild: this.guild,
				config: {
					guildId: this.guild.id,
					channel: null,
					livestreamChannel: null,
					genshinRole: null,
					hsrRole: null,
					zzzRole: null,
					planetRole: null,
					forumThreads: { genshin: null, hsr: null, zzz: null, planet: null }
				},
				settings: {
					guildId: this.guild.id,
					autoSendEnabled: true,
					autoSendOptions: { channel: true, threads: true },
					livestreamAnnouncementsEnabled: true,
					favoriteGames: { enabled: false, games: { genshin: true, hkrpg: true, nap: true, hyg: false } }
				},
				language: 'en',
				fetchedAt: new Date().toISOString()
			};
			this.baselineSnapshot = emptySnapshot;
			this.applySnapshot(emptySnapshot);
			this.confirmReset = false;
			this.statusBanner = { tone: 'ok', text: res.data.message || 'Server settings reset.' };
		} catch {
			this.statusBanner = { tone: 'err', text: 'Could not reset settings. Please try again.' };
		} finally {
			this.resetting = false;
		}
	}

	async copyCommandSheet(): Promise<void> {
		try {
			await navigator.clipboard.writeText(this.slashCommandSheet);
		} catch {
			// ignore clipboard restriction
		}
		this.copiedCmds = true;
		setTimeout(() => {
			this.copiedCmds = false;
		}, 1500);
	}
}
