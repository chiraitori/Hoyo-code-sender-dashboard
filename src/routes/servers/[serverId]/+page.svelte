<script lang="ts">
	import { untrack } from 'svelte';
	import { slide } from 'svelte/transition';
	import DiscordPreview from '#lib/components/DiscordPreview.svelte';
	import ChannelsDeliveryTab from '#lib/components/workspace/ChannelsDeliveryTab.svelte';
	import RolesGamesTab from '#lib/components/workspace/RolesGamesTab.svelte';
	import PostCodeTab from '#lib/components/workspace/PostCodeTab.svelte';
	import DiagnosticsTab from '#lib/components/workspace/DiagnosticsTab.svelte';
	import { ServerWorkspaceStore, type WorkspaceTab } from '#lib/client/ServerWorkspaceStore.svelte.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const store = new ServerWorkspaceStore(
		untrack(() => data.snapshot),
		untrack(() => data.activeCodes)
	);

	$effect(() => {
		store.syncFromData(data.snapshot, data.activeCodes);
	});

	const tabs: Array<{ id: WorkspaceTab; label: string }> = [
		{ id: 'channels', label: 'Channels & Delivery' },
		{ id: 'roles', label: 'Roles & Games' },
		{ id: 'postcode', label: 'Post Code' },
		{ id: 'diagnostics', label: 'Diagnostics & Reset' }
	];

	function handleTabKeydown(e: KeyboardEvent, currentIndex: number) {
		let nextIndex = currentIndex;
		if (e.key === 'ArrowRight') nextIndex = (currentIndex + 1) % tabs.length;
		else if (e.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
		else if (e.key === 'Home') nextIndex = 0;
		else if (e.key === 'End') nextIndex = tabs.length - 1;
		else return;

		e.preventDefault();
		const targetTab = tabs[nextIndex];
		store.activeTab = targetTab.id;
		const el = document.getElementById(`tab-${targetTab.id}`);
		el?.focus();
	}
</script>

<div class="space-y-5">
	<!-- Server Header -->
	<div class="zzz-card p-5 flex flex-wrap items-center justify-between gap-4">
		<div class="flex items-center gap-3.5 min-w-0">
			<a href="/servers" class="zzz-pill zzz-btn-dark px-3.5 py-1.5 text-xs shrink-0">
				Back
			</a>
			{#if store.guild.icon}
				<img
					src={store.guild.icon}
					alt={store.guild.name}
					class="w-11 h-11 rounded-xl border border-white/15 shrink-0"
				/>
			{/if}
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2.5">
					<h1 class="text-xl md:text-2xl font-bold tracking-tight text-white truncate">{store.guild.name}</h1>
					<span
						class="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-0.5 rounded-full border {store.hasAnyDestination
							? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
							: 'bg-amber-500/15 border-amber-500/35 text-amber-300'}"
					>
						<span class="w-1.5 h-1.5 rounded-full {store.hasAnyDestination ? 'bg-emerald-400' : 'bg-amber-400'}"></span>
						<span>{store.hasAnyDestination ? 'Configured' : 'Needs channel'}</span>
					</span>
				</div>
				<p class="text-xs text-[#9da3b4] mt-1">
					{store.guild.memberCount.toLocaleString()} members · {store.guild.channels.length} sendable channels · {store.guild.threads.length} threads · {store.guild.roles.length} roles
				</p>
			</div>
		</div>

		<div class="flex flex-wrap items-center gap-2">
			{#if store.dirty}
				<button
					type="button"
					onclick={() => store.discardChanges()}
					class="zzz-pill zzz-btn-dark px-4 py-2 text-xs"
				>
					Discard
				</button>
			{/if}
			<button
				type="button"
				disabled={store.saving}
				onclick={() => store.saveAll()}
				class="zzz-pill px-5 py-2 text-xs {store.dirty ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
			>
				{store.saving ? 'Saving...' : store.dirty ? 'Save changes' : 'Saved'}
			</button>
		</div>
	</div>

	{#if store.statusBanner}
		<div
			transition:slide={{ duration: 160 }}
			role={store.statusBanner.tone === 'err' ? 'alert' : 'status'}
			aria-live={store.statusBanner.tone === 'err' ? 'assertive' : 'polite'}
			class="rounded-xl px-4 py-3 text-xs font-semibold border {store.statusBanner.tone === 'ok'
				? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
				: 'bg-red-500/15 border-red-500/40 text-red-300'}"
		>
			{store.statusBanner.text}
		</div>
	{/if}

	<!-- Workspace Tabs (accessible single-row underline tabs) -->
	<div class="dash-tablist" role="tablist" aria-label="Server configuration sections">
		{#each tabs as tab, idx (tab.id)}
			{@const selected = store.activeTab === tab.id}
			<button
				type="button"
				id={`tab-${tab.id}`}
				role="tab"
				aria-selected={selected}
				tabindex={selected ? 0 : -1}
				onclick={() => (store.activeTab = tab.id)}
				onkeydown={(e) => handleTabKeydown(e, idx)}
				class="dash-tab"
			>
				{tab.label}
			</button>
		{/each}
	</div>

	<div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
		<div
			class="lg:col-span-7"
			role="tabpanel"
			id={`panel-${store.activeTab}`}
			aria-labelledby={`tab-${store.activeTab}`}
		>
			{#key store.activeTab}
				<div class="space-y-4 zzz-enter">
					{#if store.activeTab === 'channels'}
						<ChannelsDeliveryTab {store} />
					{:else if store.activeTab === 'roles'}
						<RolesGamesTab {store} />
					{:else if store.activeTab === 'postcode'}
						<PostCodeTab {store} />
					{:else}
						<DiagnosticsTab {store} />
					{/if}
				</div>
			{/key}
		</div>

		<aside class="lg:col-span-5 lg:sticky lg:top-24 space-y-4">
			<div class="zzz-card p-4 md:p-5 space-y-4">
				<DiscordPreview
					guild={store.guild}
					config={store.config}
					settings={store.settings}
					language={store.language}
					previewGame={store.previewGame}
					activeCodes={store.activeCodes}
					botUser={data.botStatus?.botUser ?? null}
					onSelectGame={(g) => (store.previewGame = g)}
				/>

				{#if store.selectedRoleSummary.some((s) => s.role)}
					<div class="flex flex-wrap items-center gap-1.5 pt-3 border-t border-white/10">
						<span class="text-[11px] font-medium text-[#9da3b4] mr-1">Pings:</span>
						{#each store.selectedRoleSummary as item}
							{#if item.role}
								<button
									type="button"
									onclick={() => (store.previewGame = item.game.toLowerCase() === 'gi' ? 'genshin' : item.game.toLowerCase() === 'hsr' ? 'hsr' : item.game.toLowerCase() === 'pp' ? 'planet' : 'zzz')}
									class="text-[11px] font-medium px-2 py-0.5 rounded-md bg-[#101218] border border-white/10 hover:border-white/25 text-[#d4d8e4] transition-colors cursor-pointer"
								>
									{item.game}: @{item.role.name}
								</button>
							{/if}
						{/each}
					</div>
				{/if}

				<div class="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-white/10">
					<button
						type="button"
						disabled={store.testing || !store.config.channel}
						onclick={() => store.sendTest()}
						class="zzz-pill zzz-btn-dark px-4 py-2 text-xs"
					>
						{store.testing ? 'Sending...' : 'Send test'}
					</button>

					<button
						type="button"
						disabled={store.saving}
						onclick={() => store.saveAll()}
						class="zzz-pill px-5 py-2 text-xs {store.dirty ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
					>
						{store.saving ? 'Saving...' : store.dirty ? 'Save changes' : 'Saved'}
					</button>
				</div>
			</div>
		</aside>
	</div>
</div>
