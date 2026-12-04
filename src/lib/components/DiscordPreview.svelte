<script lang="ts">
	import {
		GAME_META,
		GAME_ORDER,
		formatRewardsText,
		type GameCode,
		type GameId,
		type GuildDetails,
		type ServerConfig,
		type ServerSettings,
		type SupportedLanguage
	} from '#lib/types.ts';

	interface Props {
		guild: GuildDetails;
		config: ServerConfig;
		settings: ServerSettings;
		language: SupportedLanguage;
		previewGame: GameId;
		activeCodes: GameCode[];
		botUser?: { username: string; avatar: string | null } | null;
		onSelectGame: (game: GameId) => void;
	}

	let {
		guild,
		config,
		settings,
		language,
		previewGame,
		activeCodes,
		botUser = null,
		onSelectGame
	}: Props = $props();
	let previewMode = $state<'regular' | 'livestream'>('regular');

	const LANG_COPY: Record<
		SupportedLanguage,
		{
			newCodes: (game: string) => string;
			liveHeader: (game: string) => string;
			liveTitle: (game: string) => string;
			liveSubtitle: (version: string, count: number) => string;
			codeLabel: string;
			rewardLabel: string;
			redeemLink: string;
			expiresLabel: string;
			expiresSample: string;
			redeemHere: string;
			officialStream: string;
			watchLabel: string;
			supportFooter: string;
			timestampHeader: string;
			timestampFooter: string;
			emptyLive: string;
			empty: string;
		}
	> = {
		en: {
			newCodes: (g) => `New ${g} Codes!`,
			liveHeader: (g) => `New ${g} Livestream Codes!`,
			liveTitle: (g) => `${g} Livestream Codes`,
			liveSubtitle: (v, n) => `Version ${v} — ${n} code${n === 1 ? '' : 's'} available`,
			codeLabel: 'Code 1',
			rewardLabel: 'Reward',
			redeemLink: 'Click to Redeem',
			expiresLabel: 'Expires',
			expiresSample: 'in 12 hours',
			redeemHere: 'Redeem Here',
			officialStream: 'Official Livestream',
			watchLabel: 'Watch',
			supportFooter: 'Support: github.com/sponsors/chiraitori | chiraitori.dev',
			timestampHeader: '7:46 PM',
			timestampFooter: 'Today at 7:45 PM',
			emptyLive: 'No active livestream code right now — preview shows sample format.',
			empty: 'No active code right now'
		},
		jp: {
			newCodes: (g) => `${g} 新着コード！`,
			liveHeader: (g) => `New ${g} Livestream Codes!`,
			liveTitle: (g) => `${g} 予告番組コード`,
			liveSubtitle: (v, n) => `バージョン ${v} — コード ${n} 件`,
			codeLabel: 'コード 1',
			rewardLabel: '報酬',
			redeemLink: 'コードを入力する',
			expiresLabel: '有効期限',
			expiresSample: '12時間後',
			redeemHere: '交換リンク',
			officialStream: 'Official Livestream',
			watchLabel: 'Watch',
			supportFooter: 'サポート: github.com/sponsors/chiraitori | chiraitori.dev',
			timestampHeader: '19:46',
			timestampFooter: '今日 19:45',
			emptyLive: '配信中の限定コードがないためサンプルを表示しています。',
			empty: '現在利用可能なコードはありません'
		},
		vi: {
			newCodes: (g) => `Mã code mới cho ${g}!`,
			liveHeader: (g) => `New ${g} Livestream Codes!`,
			liveTitle: (g) => `Code livestream ${g}`,
			liveSubtitle: (v, n) => `Phiên bản ${v} - Tìm thấy ${n} code!`,
			codeLabel: 'Code 1',
			rewardLabel: 'Phần thưởng',
			redeemLink: 'Nhấn để nhận',
			expiresLabel: 'Hết hạn',
			expiresSample: 'trong 12 giờ nữa',
			redeemHere: 'Nhận code tại đây',
			officialStream: 'Official Livestream',
			watchLabel: 'Watch',
			supportFooter: 'Hỗ trợ: github.com/sponsors/chiraitori | chiraitori.dev',
			timestampHeader: '7:46 CH',
			timestampFooter: 'Today at 7:45 CH',
			emptyLive: 'Hiện chưa có code livestream — hiển thị mẫu bố cục thực tế.',
			empty: 'Hiện chưa có mã đang hoạt động'
		}
	};

	const SAMPLE_LIVESTREAM: Record<GameId, { version: string; code: string; rewards: string; streamEn: string; streamJp: string }> = {
		zzz: {
			version: '3.4',
			code: 'SUNCHASER',
			rewards: '30,000 Denny, 300 Polychrome, 3 Senior Investigator Log, 2 W-Engine Battery',
			streamEn: 'https://www.youtube.com/@ZZZ_Official/live',
			streamJp: 'https://www.youtube.com/@ZZZ_JP/live'
		},
		genshin: {
			version: '7.3',
			code: 'THEWORLDSHELOVES',
			rewards: '100 Primogem, 10 Mystic Enhancement Ore',
			streamEn: 'https://www.youtube.com/@GenshinImpact/live',
			streamJp: 'https://www.youtube.com/@Genshin_JP/live'
		},
		hsr: {
			version: '3.8',
			code: 'HSRLIVE100',
			rewards: '100 Stellar Jade, 50,000 Credit',
			streamEn: 'https://www.youtube.com/@HonkaiStarRail/live',
			streamJp: 'https://www.youtube.com/@Houkaistarrail_jp/live'
		},
		planet: {
			version: '1.0',
			code: 'PTPLLIVE01',
			rewards: '20 Curio Sea Whistle',
			streamEn: 'https://www.youtube.com/@PetitPlanetGame/live',
			streamJp: 'https://www.youtube.com/@PetitPlanet_JP/live'
		}
	};

	const meta = $derived(GAME_META[previewGame]);
	const copy = $derived(LANG_COPY[language] ?? LANG_COPY.en);

	const liveCode = $derived.by(() => {
		const pool = activeCodes.filter((c) => c.game === previewGame && !c.isExpired);
		if (previewMode === 'livestream') {
			return pool.find((c) => c.isLivestream) ?? null;
		}
		return pool.find((c) => !c.isLivestream) ?? pool[0] ?? null;
	});

	const sampleLiveFallback = $derived(SAMPLE_LIVESTREAM[previewGame]);

	const selectedRole = $derived.by(() => {
		const roleId = config[meta.roleField];
		if (!roleId) return null;
		return guild.roles.find((r) => r.id === roleId) ?? null;
	});

	const roleBadgeStyle = $derived.by(() => {
		const c = selectedRole?.color;
		if (c && c !== '#000000') {
			return `color: ${c}; background-color: rgba(88, 101, 242, 0.18);`;
		}
		return 'color: #c9cdfb; background-color: rgba(88, 101, 242, 0.28);';
	});

	const targetChannelLabel = $derived.by(() => {
		const threadId = config.forumThreads?.[previewGame];
		if (previewMode === 'regular' && settings.autoSendOptions.threads && threadId) {
			const thread = guild.threads.find((t) => t.id === threadId);
			if (thread) return `${thread.name} (thread)`;
		}
		const chId =
			previewMode === 'livestream'
				? config.livestreamChannel || config.channel
				: config.channel || (settings.autoSendOptions.threads ? threadId : null);
		if (!chId) return 'No channel selected';
		const ch = guild.channels.find((c) => c.id === chId);
		if (ch) return ch.name;
		const th = guild.threads.find((t) => t.id === chId);
		return th ? `${th.name} (thread)` : 'channel';
	});

	const isGameEnabled = $derived.by(() => {
		if (!settings.autoSendEnabled) return false;
		if (previewMode === 'livestream' && !settings.livestreamAnnouncementsEnabled) return false;
		if (!settings.favoriteGames.enabled) return true;
		const val = settings.favoriteGames.games[meta.dbKey];
		return meta.optInWhenFiltered ? val === true : val !== false;
	});

	const hasDestination = $derived(
		previewMode === 'livestream'
			? Boolean(config.livestreamChannel || config.channel)
			: Boolean(
					(settings.autoSendOptions.channel && config.channel) ||
						(settings.autoSendOptions.threads && config.forumThreads?.[previewGame]) ||
						config.channel
				)
	);
	const willDeliver = $derived(isGameEnabled && hasDestination);
	const embedBarColor = $derived(previewMode === 'livestream' ? '#ffd700' : '#00ff00');
</script>

<div class="space-y-3">
	<div class="flex flex-wrap items-center justify-between gap-2">
		<span class="text-sm font-bold text-white">Live Discord preview</span>
		<div
			class="inline-flex items-center gap-0.5 p-1 rounded-lg bg-[#0d0f14] border border-white/10"
			role="group"
			aria-label="Preview game"
		>
			{#each GAME_ORDER as g (g)}
				{@const selected = previewGame === g}
				<button
					type="button"
					aria-pressed={selected}
					onclick={() => onSelectGame(g)}
					class="px-2.5 py-1 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer {selected
						? 'bg-[#222634] text-white border border-white/15'
						: 'text-[#9da3b4] hover:text-white border border-transparent'}"
				>
					<span class="w-1.5 h-1.5 rounded-full {GAME_META[g].dotClass}"></span>
					<span>{GAME_META[g].short}</span>
				</button>
			{/each}
		</div>
	</div>

	<div
		class="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#0d0f14] border border-white/10"
		role="group"
		aria-label="Notification format"
	>
		<button
			type="button"
			aria-pressed={previewMode === 'regular'}
			onclick={() => (previewMode = 'regular')}
			class="px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer {previewMode === 'regular'
				? 'bg-[#222634] text-white border border-emerald-400/40'
				: 'text-[#9da3b4] hover:text-white border border-transparent'}"
		>
			<span class="w-1.5 h-1.5 rounded-full bg-[#00ff00]"></span>
			<span>Regular drop</span>
		</button>
		<button
			type="button"
			aria-pressed={previewMode === 'livestream'}
			onclick={() => (previewMode = 'livestream')}
			class="px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer {previewMode === 'livestream'
				? 'bg-[#222634] text-white border border-amber-400/45'
				: 'text-[#9da3b4] hover:text-white border border-transparent'}"
		>
			<span class="w-1.5 h-1.5 rounded-full bg-[#ffd700]"></span>
			<span>Livestream notice</span>
		</button>
	</div>

	<div class="discord-box text-xs">
		<div class="px-3.5 py-2 bg-[#2b2d31] border-b border-[#1e1f22] flex items-center justify-between gap-2">
			<span class="font-mono-hdd font-medium text-[#dbdee1] truncate inline-flex items-center gap-1.5">
				<span class="text-[#80848e] font-bold">#</span>
				<span class="truncate">{targetChannelLabel}</span>
			</span>
			<span
				class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-semibold whitespace-nowrap border {willDeliver
					? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
					: 'bg-amber-500/15 border-amber-500/35 text-amber-300'}"
			>
				<span class="w-1.5 h-1.5 rounded-full {willDeliver ? 'bg-emerald-400' : 'bg-amber-400'}"></span>
				<span>{willDeliver ? 'Active' : !hasDestination ? 'Needs channel' : 'Paused'}</span>
			</span>
		</div>

		<div class="p-3.5 flex items-start gap-3">
			{#if botUser?.avatar}
				<img
					src={botUser.avatar}
					alt={botUser.username}
					class="w-9 h-9 rounded-full shrink-0 mt-0.5"
				/>
			{:else}
				<div
					class="w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 text-[#08080a] mt-0.5"
					style="background: {meta.color};"
				>
					HC
				</div>
			{/if}

			<div class="flex-1 min-w-0">
				<div class="flex flex-wrap items-center gap-1.5 leading-snug">
					<span class="font-semibold text-[13px] text-[#f2f3f5]">{botUser?.username || 'HoYo Code Sender'}</span>
					<span
						class="inline-flex items-center gap-0.5 px-1.5 py-[1px] rounded-[4px] bg-[#5865f2] text-white text-[10px] font-semibold leading-tight"
					>
						<svg width="10" height="10" viewBox="0 0 16 16" fill="none" aria-hidden="true">
							<path
								d="M13 4.5L6.5 11L3 7.5"
								stroke="currentColor"
								stroke-width="2.2"
								stroke-linecap="round"
								stroke-linejoin="round"
							/>
						</svg>
						<span>APP</span>
					</span>
					<span class="text-[11px] text-[#949ba4]">{copy.timestampHeader}</span>
				</div>

				{#if selectedRole || previewMode === 'livestream'}
					<div class="mt-0.5 flex flex-wrap items-center gap-1.5 text-[13px]">
						{#if selectedRole}
							<span class="inline-block px-1 py-[1px] rounded-[3px] font-medium" style={roleBadgeStyle}>
								@{selectedRole.name}
							</span>
						{/if}
						{#if previewMode === 'livestream'}
							<span class="inline-flex items-center gap-1 font-semibold text-[#f2f3f5]">
								<span class="w-2.5 h-2.5 rounded-sm inline-block {meta.dotClass}"></span>
								<span>{copy.liveHeader(meta.label)}</span>
							</span>
						{/if}
					</div>
				{/if}

				{#key previewGame + previewMode + language}
					<div class="discord-embed mt-1.5 p-3 space-y-2 zzz-enter" style="border-left-color: {embedBarColor};">
						<div class="text-[13px] font-bold text-[#f2f3f5] flex items-center gap-1.5 leading-snug">
							<span class="w-2.5 h-2.5 rounded-sm shrink-0 {meta.dotClass}"></span>
							<span>
								{previewMode === 'livestream' ? copy.liveTitle(meta.label) : copy.newCodes(meta.label)}
							</span>
						</div>

						{#if previewMode === 'regular'}
							{#if liveCode}
								<div class="space-y-0.5 text-[13px] leading-[1.375]">
									<div class="font-bold text-[#f2f3f5] tracking-wide">{liveCode.code}</div>
									<div>
										<a
											href={liveCode.redeemUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="text-[#00a8fc] hover:underline font-medium"
										>
											{copy.redeemLink}
										</a>
									</div>
									<div class="text-[#dbdee1]">
										└ {copy.rewardLabel}: {formatRewardsText(liveCode.rewards)}
									</div>
								</div>
							{:else}
								<div class="text-[#949ba4] text-[12px]">{copy.empty}</div>
							{/if}
						{:else}
							{@const displayCode = liveCode?.code ?? sampleLiveFallback.code}
							{@const displayUrl = liveCode?.redeemUrl ?? meta.buildRedeemUrl(displayCode)}
							{@const displayRewards = liveCode?.rewards ?? sampleLiveFallback.rewards}
							<div class="space-y-2 text-[13px] leading-[1.375]">
								<div class="text-[#dbdee1]">{copy.liveSubtitle(sampleLiveFallback.version, 1)}</div>
								<div class="space-y-0.5">
									<div class="text-xs font-bold text-[#f2f3f5]">{copy.codeLabel}</div>
									<div>
										<code class="px-1.5 py-0.5 rounded bg-[#1e1f22] border border-white/10 font-mono-hdd text-xs text-[#f2f3f5]">
											{displayCode}
										</code>
									</div>
									<div>
										<a
											href={displayUrl}
											target="_blank"
											rel="noopener noreferrer"
											class="text-[#00a8fc] hover:underline font-medium"
										>
											{copy.redeemLink}
										</a>
									</div>
									<div class="text-[#dbdee1]">{copy.rewardLabel}: {formatRewardsText(displayRewards)}</div>
									<div class="text-[#dbdee1]">
										<span class="font-semibold">{copy.expiresLabel}:</span>
										<span class="px-1 py-0.5 rounded bg-[#3c3e44] text-[#dbdee1] text-[11px]">{copy.expiresSample}</span>
									</div>
								</div>
								<div>
									<div class="text-xs font-bold text-[#f2f3f5]">{copy.redeemHere}</div>
									<a
										href={meta.portalUrl}
										target="_blank"
										rel="noopener noreferrer"
										class="text-[#00a8fc] hover:underline font-medium"
									>
										{copy.redeemLink}
									</a>
								</div>
								<div class="space-y-0.5">
									<div class="text-xs font-bold text-[#f2f3f5] inline-flex items-center gap-1.5">
										<span class="inline-flex items-center justify-center w-4 h-3.5 rounded-[3px] bg-[#00a8fc] text-[#11131a] text-[9px] font-bold">▶</span>
										<span>{copy.officialStream}</span>
									</div>
									<div class="text-[#dbdee1] text-xs">
										🇬🇧 English:
										<a
											href={sampleLiveFallback.streamEn}
											target="_blank"
											rel="noopener noreferrer"
											class="text-[#00a8fc] hover:underline font-medium"
										>{copy.watchLabel}</a>
									</div>
									<div class="text-[#dbdee1] text-xs">
										🇯🇵 日本語:
										<a
											href={sampleLiveFallback.streamJp}
											target="_blank"
											rel="noopener noreferrer"
											class="text-[#00a8fc] hover:underline font-medium"
										>{copy.watchLabel}</a>
									</div>
								</div>

								<div
									class="mt-1 rounded-md border border-white/10 p-3 flex items-center justify-between gap-2 overflow-hidden"
									style="background: linear-gradient(135deg, rgba(255,255,255,0.06) 0%, rgba(0,0,0,0.35) 100%); border-top-color: {meta.color}40;"
								>
									<div>
										<div class="text-[10px] font-semibold uppercase tracking-wider text-[#b5bac1]">Special Program</div>
										<div class="text-xs font-bold text-white mt-0.5">{meta.label} · v{sampleLiveFallback.version}</div>
									</div>
									<span class="px-2 py-0.5 rounded bg-black/35 border border-white/10 text-[10px] font-mono-hdd text-[#dbdee1]">Banner</span>
								</div>

								{#if !liveCode}
									<div class="text-[11px] text-[#949ba4]">{copy.emptyLive}</div>
								{/if}
							</div>
						{/if}

						<div class="pt-1 text-[11px] font-medium text-[#949ba4]">
							{copy.supportFooter} • {copy.timestampFooter}
						</div>
					</div>
				{/key}
			</div>
		</div>
	</div>
</div>
