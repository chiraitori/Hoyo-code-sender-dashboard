<script lang="ts">
	import { GAME_META, GAME_ORDER, type SupportedLanguage } from '#lib/types.ts';
	import type { ServerWorkspaceStore } from '#lib/client/ServerWorkspaceStore.svelte.ts';

	let { store }: { store: ServerWorkspaceStore } = $props();
</script>

<section class="zzz-card p-5 space-y-4">
	<div class="flex items-center justify-between gap-4 pb-3.5 border-b-2 border-[#2a2a34]">
		<div>
			<h2 class="text-sm font-black text-white">Auto-send codes</h2>
			<p class="text-xs text-[#9a9aab] mt-0.5">
				Post new codes automatically when they are released.
			</p>
		</div>
		<button
			type="button"
			role="switch"
			aria-checked={store.settings.autoSendEnabled}
			aria-label="Toggle automatic code delivery"
			onclick={() => {
				store.settings.autoSendEnabled = !store.settings.autoSendEnabled;
				store.markDirty();
			}}
			class="zzz-switch"
		>
			<span class="zzz-switch-knob"></span>
		</button>
	</div>

	<div class="space-y-1.5">
		<label for="filter-channels" class="block text-xs font-bold text-[#9a9aab]">
			Filter channel list
		</label>
		<input
			id="filter-channels"
			type="text"
			bind:value={store.channelFilter}
			placeholder="Search channels by name..."
			class="zzz-input w-full px-3 py-2 text-xs font-semibold"
		/>
	</div>

	<div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
		<div class="space-y-1.5">
			<label for="cfg-channel" class="block text-xs font-bold text-[#d4d4dc]">
				Main channel
			</label>
			<select
				id="cfg-channel"
				value={store.config.channel ?? ''}
				onchange={(e) => store.setSelect('channel', e.currentTarget.value)}
				class="zzz-input w-full px-3 py-2 text-xs font-semibold cursor-pointer"
			>
				<option value="">Not set</option>
				{#each store.filteredChannels as ch (ch.id)}
					<option value={ch.id}>
						#{ch.name}{ch.type === 5 ? ' [Announcement]' : ''}{ch.canEmbed === false ? ' [No Embed]' : ''}
					</option>
				{/each}
			</select>
		</div>

		<div class="space-y-1.5">
			<label for="cfg-live-channel" class="block text-xs font-bold text-[#d4d4dc]">
				Livestream channel
			</label>
			<select
				id="cfg-live-channel"
				value={store.config.livestreamChannel ?? ''}
				onchange={(e) => store.setSelect('livestreamChannel', e.currentTarget.value)}
				class="zzz-input w-full px-3 py-2 text-xs font-semibold cursor-pointer"
			>
				<option value="">Same as main channel</option>
				{#each store.filteredChannels as ch (ch.id)}
					<option value={ch.id}>
						#{ch.name}{ch.type === 5 ? ' [Announcement]' : ''}
					</option>
				{/each}
			</select>
		</div>

		<div class="space-y-1.5 sm:col-span-2">
			<label for="cfg-lang" class="block text-xs font-bold text-[#d4d4dc]">
				Bot language
			</label>
			<select
				id="cfg-lang"
				value={store.language}
				onchange={(e) => store.setLanguage(e.currentTarget.value as SupportedLanguage)}
				class="zzz-input w-full px-3 py-2 text-xs font-semibold cursor-pointer"
			>
				<option value="en">English (EN)</option>
				<option value="jp">日本語 (JP)</option>
				<option value="vi">Tiếng Việt (VI)</option>
			</select>
		</div>
	</div>

	<div class="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t-2 border-[#2a2a34]">
		<label class="zzz-subcard px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
			<span>Post to channel</span>
			<input
				type="checkbox"
				checked={store.settings.autoSendOptions.channel}
				onchange={(e) => {
					store.settings.autoSendOptions.channel = e.currentTarget.checked;
					store.markDirty();
				}}
				class="accent-[#d8ff00] w-4 h-4"
			/>
		</label>
		<label class="zzz-subcard px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
			<span>Post to threads</span>
			<input
				type="checkbox"
				checked={store.settings.autoSendOptions.threads}
				onchange={(e) => {
					store.settings.autoSendOptions.threads = e.currentTarget.checked;
					store.markDirty();
				}}
				class="accent-[#d8ff00] w-4 h-4"
			/>
		</label>
		<label class="zzz-subcard px-3 py-2.5 flex items-center justify-between gap-2 text-xs font-bold cursor-pointer">
			<span>Stream notices</span>
			<input
				type="checkbox"
				checked={store.settings.livestreamAnnouncementsEnabled}
				onchange={(e) => {
					store.settings.livestreamAnnouncementsEnabled = e.currentTarget.checked;
					store.markDirty();
				}}
				class="accent-[#d8ff00] w-4 h-4"
			/>
		</label>
	</div>

	{#if store.guild.threads.length > 0}
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t-2 border-[#2a2a34]">
			{#each GAME_ORDER as game (game)}
				{@const meta = GAME_META[game]}
				<div class="space-y-1.5">
					<label for={`thread-${game}`} class="block text-xs font-bold text-[#d4d4dc]">
						{meta.label} thread
					</label>
					<select
						id={`thread-${game}`}
						value={store.config.forumThreads?.[game] ?? ''}
						onchange={(e) => store.setThread(game, e.currentTarget.value)}
						class="zzz-input w-full px-3 py-2 text-xs font-semibold cursor-pointer"
					>
						<option value="">Use main channel</option>
						{#each store.guild.threads as thread (thread.id)}
							<option value={thread.id}>
								#{thread.name}{thread.parentName ? ` (${thread.parentName})` : ''}
							</option>
						{/each}
					</select>
				</div>
			{/each}
		</div>
	{/if}
</section>
