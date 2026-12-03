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
</script>

<div class="space-y-5">
	<!-- Server Header -->
	<div class="zzz-card p-5 flex flex-wrap items-center justify-between gap-4">
		<div class="flex items-center gap-3.5 min-w-0">
			<a href="/servers" class="zzz-pill zzz-btn-dark px-3.5 py-1.5 text-xs shrink-0">
				<span>Back</span>
			</a>
			{#if store.guild.icon}
				<img
					src={store.guild.icon}
					alt={store.guild.name}
					class="w-11 h-11 rounded-xl border-2 border-[#08080a] shrink-0"
				/>
			{/if}
			<div class="min-w-0">
				<div class="flex flex-wrap items-center gap-2">
					<h1 class="text-xl md:text-2xl font-black text-white truncate">{store.guild.name}</h1>
					<span
						class="text-[11px] font-bold px-2.5 py-0.5 rounded-full border {store.mainChannelObj
							? 'bg-[#172110] border-[#d8ff00]/60 text-[#d8ff00]'
							: 'bg-[#2b1518] border-[#ff5d1f]/60 text-[#ff8a5c]'}"
					>
						{store.mainChannelObj ? 'Configured' : 'Needs channel'}
					</span>
				</div>
				<p class="text-xs text-[#9a9aab] mt-0.5">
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
					<span>Discard</span>
				</button>
			{/if}
			<button
				type="button"
				disabled={store.saving}
				onclick={() => store.saveAll()}
				class="zzz-pill px-5 py-2 text-xs {store.dirty ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
			>
				<span>{store.saving ? 'Saving...' : store.dirty ? 'Save changes' : 'Saved'}</span>
			</button>
		</div>
	</div>

	{#if store.statusBanner}
		<div
			transition:slide={{ duration: 160 }}
			role={store.statusBanner.tone === 'err' ? 'alert' : 'status'}
			aria-live={store.statusBanner.tone === 'err' ? 'assertive' : 'polite'}
			class="rounded-xl px-4 py-3 text-xs font-bold border-2 {store.statusBanner.tone === 'ok'
				? 'bg-[#172110] border-[#d8ff00] text-[#d8ff00]'
				: 'bg-[#2b1518] border-[#ef4444] text-[#fca5a5]'}"
		>
			{store.statusBanner.text}
		</div>
	{/if}

	<!-- Workspace Tabs -->
	<div class="flex flex-wrap items-center gap-2" role="tablist" aria-label="Server configuration sections">
		{#each tabs as tab (tab.id)}
			<button
				type="button"
				role="tab"
				aria-selected={store.activeTab === tab.id}
				onclick={() => (store.activeTab = tab.id)}
				class="zzz-pill px-4 py-2 text-xs {store.activeTab === tab.id ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
			>
				<span>{tab.label}</span>
			</button>
		{/each}
	</div>

	<div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
		<div class="lg:col-span-7" role="tabpanel">
			{#key store.activeTab}
				<div class="space-y-5 zzz-enter">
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
			<div class="zzz-card p-5 space-y-4">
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
					<div class="flex flex-wrap gap-1.5 pt-2 border-t-2 border-[#2a2a34]">
						{#each store.selectedRoleSummary as item}
							{#if item.role}
								<span class="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#131318] border border-[#31313d] text-[#d4d4dc]">
									{item.game}: @{item.role.name}
								</span>
							{/if}
						{/each}
					</div>
				{/if}

				<div class="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t-2 border-[#2a2a34]">
					<button
						type="button"
						disabled={store.testing || !store.config.channel}
						onclick={() => store.sendTest()}
						class="zzz-pill zzz-btn-dark px-4 py-2 text-xs"
					>
						<span>{store.testing ? 'Sending...' : 'Send test'}</span>
					</button>

					<button
						type="button"
						disabled={store.saving}
						onclick={() => store.saveAll()}
						class="zzz-pill px-5 py-2 text-xs {store.dirty ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
					>
						<span>{store.saving ? 'Saving...' : store.dirty ? 'Save changes' : 'Saved'}</span>
					</button>
				</div>
			</div>
		</aside>
	</div>
</div>
