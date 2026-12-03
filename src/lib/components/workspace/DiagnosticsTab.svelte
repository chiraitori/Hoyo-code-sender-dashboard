<script lang="ts">
	import { GAME_META, GAME_ORDER } from '#lib/types.ts';
	import type { ServerWorkspaceStore } from '#lib/client/ServerWorkspaceStore.svelte.ts';

	let { store }: { store: ServerWorkspaceStore } = $props();
</script>

<section class="zzz-card p-5 space-y-4">
	<div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#2a2a34]">
		<div>
			<h2 class="text-sm font-black text-white">Setup &amp; permission checks</h2>
			<p class="text-xs text-[#9a9aab] mt-0.5">
				Verify saved destinations and bot permissions across shards.
			</p>
		</div>
		<button
			type="button"
			onclick={() => store.runChannelCheck()}
			disabled={store.checkingChannels}
			class="zzz-pill zzz-btn-volt px-4 py-1.5 text-xs"
		>
			<span>{store.checkingChannels ? 'Checking...' : 'Verify channels'}</span>
		</button>
	</div>

	<div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
		{#each store.readinessChecks as item}
			<div class="zzz-subcard p-3 flex items-start justify-between gap-2 text-xs">
				<div>
					<div class="font-bold text-white">{item.label}</div>
					<div class="text-[#9a9aab] mt-0.5">{item.detail}</div>
				</div>
				<span
					class="px-2 py-0.5 rounded-full font-bold shrink-0 {item.ok
						? 'bg-[#d8ff00]/15 text-[#d8ff00]'
						: 'bg-[#ff5d1f]/20 text-[#ff8a5c]'}"
				>
					{item.ok ? 'OK' : 'Check'}
				</span>
			</div>
		{/each}
	</div>

	{#if store.checkResult}
		<div class="zzz-subcard p-3.5 space-y-2 text-xs">
			<div class="font-bold text-white">Live verification targets</div>
			<div class="space-y-1.5">
				{#each store.checkResult.targets as target}
					<div class="flex items-center justify-between gap-2">
						<span class="text-[#c7c7d4]">
							{target.label}: {target.name ? `#${target.name}` : 'Unset'}
						</span>
						<span
							class="font-mono-hdd font-bold {target.status === 'ok'
								? 'text-[#d8ff00]'
								: 'text-[#ff8a5c]'}"
						>
							{target.status}
						</span>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<div class="pt-2 border-t-2 border-[#2a2a34] space-y-2.5">
		<div class="text-xs font-black text-white">Test deliveries</div>
		<div class="flex flex-wrap gap-2">
			<button
				type="button"
				disabled={store.testing || !store.config.channel}
				onclick={() => store.sendTest()}
				class="zzz-pill zzz-btn-dark px-4 py-2 text-xs"
			>
				<span>Send basic test</span>
			</button>
			{#each GAME_ORDER as g (g)}
				<button
					type="button"
					disabled={store.testing || !store.config.channel}
					onclick={() => store.sendTest(g)}
					class="zzz-pill zzz-btn-dark px-3.5 py-2 text-xs"
				>
					<span>Test {GAME_META[g].short}</span>
				</button>
			{/each}
		</div>
	</div>
</section>

<section class="zzz-card p-5 space-y-3">
	<div class="flex items-center justify-between gap-2">
		<h2 class="text-sm font-black text-white">Equivalent slash commands</h2>
		<button
			type="button"
			onclick={() => store.copyCommandSheet()}
			aria-label={`${store.copiedCmds ? 'Copied' : 'Copy'} equivalent slash commands`}
			class="zzz-pill px-3 py-1 text-xs {store.copiedCmds ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
		>
			<span>{store.copiedCmds ? 'Copied' : 'Copy'}</span>
		</button>
	</div>
	<pre class="zzz-subcard p-3.5 font-mono-hdd text-xs text-[#d8ff00] overflow-x-auto">{store.slashCommandSheet}</pre>
</section>

<section class="zzz-subcard p-4 flex flex-wrap items-center justify-between gap-3">
	<div>
		<div class="text-xs font-black text-[#ff8585]">Reset settings</div>
		<p class="text-xs text-[#9a9aab] mt-0.5">
			Clear all saved channels, roles, threads, and language preferences for {store.guild.name}.
		</p>
	</div>
	{#if store.confirmReset}
		<div class="flex items-center gap-2">
			<button
				type="button"
				onclick={() => (store.confirmReset = false)}
				class="zzz-pill zzz-btn-dark px-3.5 py-1.5 text-xs"
			>
				<span>Cancel</span>
			</button>
			<button
				type="button"
				disabled={store.resetting}
				onclick={() => store.resetServer()}
				class="zzz-pill zzz-btn-danger px-4 py-1.5 text-xs"
			>
				<span>{store.resetting ? 'Resetting...' : 'Confirm reset'}</span>
			</button>
		</div>
	{:else}
		<button
			type="button"
			onclick={() => (store.confirmReset = true)}
			class="zzz-pill zzz-btn-danger px-4 py-1.5 text-xs"
		>
			<span>Reset</span>
		</button>
	{/if}
</section>
