<script lang="ts">
	import { GAME_META, GAME_ORDER } from '#lib/types.ts';
	import type { ServerWorkspaceStore } from '#lib/client/ServerWorkspaceStore.svelte.ts';

	let { store }: { store: ServerWorkspaceStore } = $props();
</script>

<section class="zzz-card p-5 space-y-4">
	<div class="pb-3 border-b-2 border-[#2a2a34]">
		<h2 class="text-sm font-black text-white">Post codes to {store.guild.name}</h2>
		<p class="text-xs text-[#9a9aab] mt-0.5">
			Send 1–3 redemption codes immediately to your saved channel or game thread, with optional role ping and note.
		</p>
	</div>

	<form onsubmit={(e) => store.submitPostCode(e)} class="space-y-4">
		<div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
			<div class="space-y-1.5">
				<label for="post-game" class="block text-xs font-bold text-[#d4d4dc]">
					Game
				</label>
				<select
					id="post-game"
					bind:value={store.postGame}
					onchange={() => (store.previewGame = store.postGame)}
					class="zzz-input w-full px-3 py-2 text-xs font-semibold cursor-pointer"
				>
					{#each GAME_ORDER as game (game)}
						<option value={game}>{GAME_META[game].label}</option>
					{/each}
				</select>
			</div>

			<div class="space-y-1.5">
				<label for="post-target" class="block text-xs font-bold text-[#d4d4dc]">
					Destination
				</label>
				<select
					id="post-target"
					bind:value={store.postTarget}
					class="zzz-input w-full px-3 py-2 text-xs font-semibold cursor-pointer"
				>
					<option value="auto">Auto (thread if set, else main)</option>
					<option value="channel">Main channel</option>
					<option value="livestream">Livestream channel</option>
					<option value="thread">Game forum thread</option>
				</select>
			</div>
		</div>

		{#if store.quickFillCodes.length > 0}
			<div class="space-y-1.5">
				<div class="text-xs font-bold text-[#9a9aab]">
					Quick-fill live {GAME_META[store.postGame].short} codes
				</div>
				<div class="flex flex-wrap gap-1.5">
					{#each store.quickFillCodes as qc (qc.code)}
						<button
							type="button"
							onclick={() => store.fillCodeSlot(qc.code)}
							class="zzz-pill zzz-btn-dark px-3 py-1 text-xs font-mono-hdd"
						>
							<span>+ {qc.code}</span>
						</button>
					{/each}
				</div>
			</div>
		{/if}

		<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
			<input
				type="text"
				bind:value={store.postCode1}
				aria-label="Redemption code 1"
				placeholder="Code 1 (required)"
				maxlength={32}
				class="zzz-input px-3 py-2 text-xs font-mono-hdd uppercase font-bold"
			/>
			<input
				type="text"
				bind:value={store.postCode2}
				aria-label="Redemption code 2 (optional)"
				placeholder="Code 2 (optional)"
				maxlength={32}
				class="zzz-input px-3 py-2 text-xs font-mono-hdd uppercase font-bold"
			/>
			<input
				type="text"
				bind:value={store.postCode3}
				aria-label="Redemption code 3 (optional)"
				placeholder="Code 3 (optional)"
				maxlength={32}
				class="zzz-input px-3 py-2 text-xs font-mono-hdd uppercase font-bold"
			/>
		</div>

		<div class="space-y-1.5">
			<label for="post-note" class="block text-xs font-bold text-[#d4d4dc]">
				Optional note
			</label>
			<textarea
				id="post-note"
				bind:value={store.postMessage}
				rows="2"
				maxlength={500}
				placeholder="Optional note shown in the Discord embed..."
				class="zzz-input w-full px-3 py-2 text-xs font-semibold"
			></textarea>
		</div>

		<div class="flex flex-wrap items-center justify-between gap-3 pt-2 border-t-2 border-[#2a2a34]">
			<label class="inline-flex items-center gap-2 text-xs font-bold text-[#d4d4dc] cursor-pointer">
				<input type="checkbox" bind:checked={store.postMentionRole} class="accent-[#d8ff00] w-4 h-4" />
				<span>Ping configured {GAME_META[store.postGame].short} role</span>
			</label>

			<button
				type="submit"
				disabled={store.postingCode || !store.config.channel}
				class="zzz-pill zzz-btn-volt px-5 py-2 text-xs"
			>
				<span>{store.postingCode ? 'Posting...' : 'Post to Discord'}</span>
			</button>
		</div>
	</form>
</section>
