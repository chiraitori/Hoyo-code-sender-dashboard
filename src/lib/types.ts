import {
	GAME_META,
	GAME_ORDER,
	WebGameProfile,
	GameRegistry,
	defaultGameRegistry,
	buildRedeemUrl,
	type DbGameKey,
	type GameId,
	type GameProfileSpec,
	type SupportedLanguage
} from './domain/games.ts';
import {
	TelemetryFormatter,
	formatRewardsText,
	formatVersionTag
} from './domain/formatters.ts';

export {
	GAME_META,
	GAME_ORDER,
	WebGameProfile,
	GameRegistry,
	defaultGameRegistry,
	buildRedeemUrl,
	TelemetryFormatter,
	formatRewardsText,
	formatVersionTag,
	type DbGameKey,
	type GameId,
	type GameProfileSpec,
	type SupportedLanguage
};

export interface GameCode {
	code: string;
	game: GameId;
	rewards: string;
	isExpired: boolean;
	timestamp: string;
	isLivestream: boolean;
	redeemUrl: string;
}

export interface BotPublicStats {
	guildCount: number;
	servers: number;
	userCount: number;
	channelCount: number;
	shardCount: number;
	ping: number;
	uptime: number;
	status: number;
	version: string;
	botUser: {
		username: string;
		id: string;
		avatar: string | null;
	} | null;
}

export interface BotPingInfo {
	ok: boolean;
	botReady: boolean;
	shardCount: number;
	authMode: string;
	serverTime: number;
	latencyMs: number;
	requestId: string | null;
}

export interface BotCommand {
	name: string;
	description: string;
	options?: Array<{ name: string; description?: string; required?: boolean }>;
}

export interface GuildSummary {
	id: string;
	name: string;
	icon: string | null;
	memberCount?: number;
	joinedAt?: string | null;
	owner?: boolean;
	botPresent: boolean;
}

export interface LivestreamStatus {
	game: GameId;
	version: string | null;
	streamTime: number;
	disabled: boolean;
	found: boolean;
	distributed: boolean;
	source: string | null;
	codeCount: number;
}

export interface ChannelDiagnosticTarget {
	label: string;
	id: string | null;
	name: string | null;
	status: 'ok' | 'unset' | 'missing' | 'missing_embed';
	canEmbed: boolean | null;
}

export interface ChannelCheckResult {
	valid: boolean;
	error: string | null;
	checkedAt: string;
	targets: ChannelDiagnosticTarget[];
}

export interface GuildChannel {
	id: string;
	name: string;
	type: number;
	position: number;
	canEmbed?: boolean;
}

export interface GuildThread {
	id: string;
	name: string;
	type: number;
	parentId: string | null;
	parentName: string | null;
}

export interface GuildRole {
	id: string;
	name: string;
	color: string;
	position: number;
	mentionable: boolean;
	managed: boolean;
}

export interface GuildDetails {
	id: string;
	name: string;
	memberCount: number;
	icon: string | null;
	ownerId: string;
	channels: GuildChannel[];
	threads: GuildThread[];
	roles: GuildRole[];
}

export interface ServerConfig {
	guildId: string;
	genshinRole: string | null;
	hsrRole: string | null;
	zzzRole: string | null;
	planetRole: string | null;
	channel: string | null;
	livestreamChannel: string | null;
	forumThreads: Record<GameId, string | null>;
}

export interface ServerSettings {
	guildId: string;
	autoSendEnabled: boolean;
	autoSendOptions: {
		channel: boolean;
		threads: boolean;
	};
	livestreamAnnouncementsEnabled: boolean;
	favoriteGames: {
		enabled: boolean;
		games: {
			genshin: boolean;
			hkrpg: boolean;
			nap: boolean;
			hyg: boolean;
		};
	};
	channelStatus?: {
		isInvalid: boolean;
		lastError: string | null;
		lastChecked: string | null;
	};
}

export interface ServerSnapshot {
	guild: GuildDetails;
	config: ServerConfig;
	settings: ServerSettings;
	language: SupportedLanguage;
	fetchedAt: string;
}
