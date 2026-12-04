export type GameId = 'genshin' | 'hsr' | 'zzz' | 'planet';
export type DbGameKey = 'genshin' | 'hkrpg' | 'nap' | 'hyg';
export type SupportedLanguage = 'en' | 'jp' | 'vi';

export interface GameProfileSpec {
	id: GameId;
	dbKey: DbGameKey;
	apiKey: DbGameKey;
	label: string;
	short: string;
	tape: string;
	dotClass: string;
	color: string;
	roleField: 'genshinRole' | 'hsrRole' | 'zzzRole' | 'planetRole';
	redeemBase: string;
	portalUrl: string;
	inGameRedeem?: boolean;
	optInWhenFiltered?: boolean;
	aliases: readonly string[];
}

export class WebGameProfile {
	readonly id: GameId;
	readonly dbKey: DbGameKey;
	readonly apiKey: DbGameKey;
	readonly label: string;
	readonly short: string;
	readonly tape: string;
	readonly dotClass: string;
	readonly color: string;
	readonly roleField: 'genshinRole' | 'hsrRole' | 'zzzRole' | 'planetRole';
	readonly redeemBase: string;
	readonly portalUrl: string;
	readonly inGameRedeem: boolean;
	readonly optInWhenFiltered: boolean;
	readonly aliases: readonly string[];

	constructor(spec: GameProfileSpec) {
		this.id = spec.id;
		this.dbKey = spec.dbKey;
		this.apiKey = spec.apiKey;
		this.label = spec.label;
		this.short = spec.short;
		this.tape = spec.tape;
		this.dotClass = spec.dotClass;
		this.color = spec.color;
		this.roleField = spec.roleField;
		this.redeemBase = spec.redeemBase;
		this.portalUrl = spec.portalUrl;
		this.inGameRedeem = Boolean(spec.inGameRedeem);
		this.optInWhenFiltered = Boolean(spec.optInWhenFiltered);
		this.aliases = Object.freeze([...spec.aliases]);
	}

	buildRedeemUrl(code: string): string {
		if (!this.redeemBase) return this.portalUrl;
		return `${this.redeemBase}${encodeURIComponent(code)}`;
	}
}

export class GameRegistry {
	private readonly profiles: readonly WebGameProfile[];
	private readonly byId: Map<GameId, WebGameProfile>;
	private readonly byDbKey: Map<DbGameKey, WebGameProfile>;
	private readonly byAlias: Map<string, WebGameProfile>;

	constructor(profiles: WebGameProfile[]) {
		this.profiles = Object.freeze([...profiles]);
		this.byId = new Map();
		this.byDbKey = new Map();
		this.byAlias = new Map();

		for (const profile of this.profiles) {
			this.byId.set(profile.id, profile);
			this.byDbKey.set(profile.dbKey, profile);
			this.registerAlias(profile.id, profile);
			this.registerAlias(profile.dbKey, profile);
			for (const alias of profile.aliases) {
				this.registerAlias(alias, profile);
			}
		}
	}

	private registerAlias(raw: string, profile: WebGameProfile): void {
		const cleaned = raw.trim().toLowerCase();
		if (cleaned) {
			this.byAlias.set(cleaned, profile);
		}
	}

	list(): readonly WebGameProfile[] {
		return this.profiles;
	}

	getIds(): GameId[] {
		return this.profiles.map((profile) => profile.id);
	}

	isGameId(raw: unknown): raw is GameId {
		return typeof raw === 'string' && this.byId.has(raw as GameId);
	}

	getById(id: GameId): WebGameProfile {
		const found = this.byId.get(id);
		if (!found) {
			throw new Error(`Unknown GameId: ${String(id)}`);
		}
		return found;
	}

	getByDbKey(dbKey: DbGameKey): WebGameProfile {
		const found = this.byDbKey.get(dbKey);
		if (!found) {
			throw new Error(`Unknown DbGameKey: ${String(dbKey)}`);
		}
		return found;
	}

	parseGameParam(raw: string | null | undefined): GameId | 'all' {
		if (!raw) return 'all';
		return this.byAlias.get(raw.trim().toLowerCase())?.id ?? 'all';
	}

	toGameApiMap(): Record<GameId, DbGameKey> {
		return Object.fromEntries(this.profiles.map((p) => [p.id, p.apiKey])) as Record<GameId, DbGameKey>;
	}

	toMetaRecord(): Record<GameId, WebGameProfile> {
		return Object.fromEntries(this.profiles.map((p) => [p.id, p])) as Record<GameId, WebGameProfile>;
	}
}

export const defaultGameRegistry = new GameRegistry([
	new WebGameProfile({
		id: 'zzz',
		dbKey: 'nap',
		apiKey: 'nap',
		label: 'Zenless Zone Zero',
		short: 'ZZZ',
		tape: 'TAPE 01',
		dotClass: 'dot-zzz',
		color: '#d8ff00',
		roleField: 'zzzRole',
		redeemBase: 'https://zenless.hoyoverse.com/redemption?code=',
		portalUrl: 'https://zenless.hoyoverse.com/redemption',
		aliases: ['zzz', 'nap', 'zenless-zone-zero', 'zenlesszonezero']
	}),
	new WebGameProfile({
		id: 'genshin',
		dbKey: 'genshin',
		apiKey: 'genshin',
		label: 'Genshin Impact',
		short: 'GI',
		tape: 'TAPE 02',
		dotClass: 'dot-genshin',
		color: '#38bdf8',
		roleField: 'genshinRole',
		redeemBase: 'https://genshin.hoyoverse.com/en/gift?code=',
		portalUrl: 'https://genshin.hoyoverse.com/en/gift',
		aliases: ['genshin', 'genshin-impact', 'genshinimpact']
	}),
	new WebGameProfile({
		id: 'hsr',
		dbKey: 'hkrpg',
		apiKey: 'hkrpg',
		label: 'Honkai: Star Rail',
		short: 'HSR',
		tape: 'TAPE 03',
		dotClass: 'dot-hsr',
		color: '#a78bfa',
		roleField: 'hsrRole',
		redeemBase: 'https://hsr.hoyoverse.com/gift?code=',
		portalUrl: 'https://hsr.hoyoverse.com/gift',
		aliases: ['hsr', 'hkrpg', 'starrail', 'honkai-star-rail', 'honkaistarrail']
	}),
	new WebGameProfile({
		id: 'planet',
		dbKey: 'hyg',
		apiKey: 'hyg',
		label: 'Petit Planet',
		short: 'PP',
		tape: 'TAPE 04',
		dotClass: 'dot-planet',
		color: '#34d399',
		roleField: 'planetRole',
		redeemBase: 'https://planet.hoyoverse.com/en-us/redeem?code=',
		portalUrl: 'https://planet.hoyoverse.com/en-us/redeem',
		inGameRedeem: false,
		optInWhenFiltered: true,
		aliases: ['planet', 'petit-planet', 'petitplanet', 'ptpl', 'pp', 'hyg']
	})
]);

export const GAME_ORDER: GameId[] = defaultGameRegistry.getIds();
export const GAME_META: Record<GameId, WebGameProfile> = defaultGameRegistry.toMetaRecord();

export function buildRedeemUrl(game: GameId, code: string): string {
	return defaultGameRegistry.getById(game).buildRedeemUrl(code);
}
