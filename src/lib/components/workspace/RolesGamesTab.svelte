<script lang="ts">
	import { GAME_META, GAME_ORDER } from '#lib/types.ts';
	import type { ServerWorkspaceStore } from '#lib/client/ServerWorkspaceStore.svelte.ts';

	let { store }: { store: ServerWorkspaceStore } = $props();
</script>

<section class="zzz-card p-5 space-y-4">
	<div class="flex flex-wrap items-center justify-between gap-3 pb-3 border-b-2 border-[#2a2a34]">
		<div>
			<h2 class="text-sm font-black text-white">Notification role pings</h2>
			<p class="text-xs text-[#9a9aab] mt-0.5">
				Choose which Discord role to ping when a game posts new codes.
			</p>
		</div>
		<label for="filter-roles" class="sr-only">Filter roles</label>
		<input
			id="filter-roles"
			type="text"
			bind:value={store.roleFilter}
			placeholder="Filter roles..."
			class="zzz-input px-3 py-1.5 text-xs font-semibold w-full sm:w-48"
		/>
	</div>

	<div class="space-y-3">
		{#each GAME_ORDER as game (game)}
			{@const meta = GAME_META[game]}
			{@const roleId = store.config[meta.roleField]}
			{@const currentRole = roleId ? store.guild.roles.find((r) => r.id === roleId) : null}
			{@const inputId = `cfg-${game}-role`}
			<div class="zzz-subcard p-3.5 space-y-2">
				<div class="flex items-center justify-between gap-2">
					<label for={inputId} class="text-xs font-bold text-white flex items-center gap-2">
						<span class="w-2.5 h-2.5 rounded-full {meta.dotClass}"></span>
						{meta.label} role
					</label>
					{#if currentRole}
						<span class="text-[11px] font-semibold flex items-center gap-1.5 text-[#c7c7d4]">
							<span
								class="w-2.5 h-2.5 rounded-full border border-white/20"
								style="background: {currentRole.color !== '#000000' ? currentRole.color : '#5865f2'};"
							></span>
							{currentRole.mentionable ? 'Mentionable' : 'Requires Mention Everyone perm'}
						</span>
					{/if}
				</div>
				<div class="flex items-center gap-2">
					<select
						id={inputId}
						value={roleId ?? ''}
						onchange={(e) => {
							store.setSelect(meta.roleField, e.currentTarget.value);
							store.previewGame = game;
						}}
						class="zzz-input flex-1 px-3 py-2 text-xs font-semibold cursor-pointer"
					>
						<option value="">No role ping</option>
						{#each store.filteredRoles as role (role.id)}
							<option value={role.id}>@{role.name}</option>
						{/each}
					</select>
					{#if roleId}
						<button
							type="button"
							onclick={() => store.setSelect(meta.roleField, '')}
							aria-label={`Clear ${meta.label} role`}
							class="zzz-pill zzz-btn-dark px-3 py-2 text-xs"
						>
							<span>Clear</span>
						</button>
					{/if}
				</div>
			</div>
		{/each}
	</div>
</section>

<section class="zzz-card p-5 space-y-4">
	<div class="flex items-center justify-between gap-4 pb-3.5 border-b-2 border-[#2a2a34]">
		<div>
			<h2 class="text-sm font-black text-white">Filter by game</h2>
			<p class="text-xs text-[#9a9aab] mt-0.5">
				When off, your server receives codes for all four games.
			</p>
		</div>
		<button
			type="button"
			role="switch"
			aria-checked={store.settings.favoriteGames.enabled}
			aria-label="Toggle favorite games filter"
			onclick={() => {
				store.settings.favoriteGames.enabled = !store.settings.favoriteGames.enabled;
				store.markDirty();
			}}
			class="zzz-switch"
		>
			<span class="zzz-switch-knob"></span>
		</button>
	</div>

	<div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
		{#each GAME_ORDER as game (game)}
			{@const meta = GAME_META[game]}
			{@const active = !store.settings.favoriteGames.enabled || store.settings.favoriteGames.games[meta.dbKey]}
			<button
				type="button"
				aria-pressed={active}
				onclick={() => store.toggleFavoriteGame(game)}
				class="zzz-subcard px-3.5 py-3 flex items-center justify-between text-xs font-black cursor-pointer hover:border-[#d8ff00] transition-colors {store.settings.favoriteGames.enabled ? '' : 'opacity-75'}"
			>
				<span class="inline-flex items-center gap-2">
					<span class="w-2.5 h-2.5 rounded-full {meta.dotClass}"></span>
					{meta.short}
				</span>
				<span class="font-mono-hdd {active ? 'text-[#d8ff00]' : 'text-[#6c6c7c]'}">
					{active ? 'On' : 'Off'}
				</span>
			</button>
		{/each}
	</div>
</section>
