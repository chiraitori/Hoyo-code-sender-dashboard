<script lang="ts">
	import { GAME_META, type GameCode } from '#lib/types.ts';

	interface Props {
		item: GameCode;
		copied: boolean;
		onCopy: (code: string) => void;
		compactRedeemOnMobile?: boolean;
	}

	let { item, copied, onCopy, compactRedeemOnMobile = false }: Props = $props();
	const meta = $derived(GAME_META[item.game]);
</script>

<div class="flex items-center gap-2 shrink-0">
	<button
		type="button"
		onclick={() => onCopy(item.code)}
		aria-label={`${copied ? 'Copied' : 'Copy'} ${item.code}`}
		class="zzz-pill px-3.5 py-1.5 text-xs {copied ? 'zzz-btn-volt' : 'zzz-btn-dark'}"
	>
		<span>{copied ? 'Copied' : 'Copy'}</span>
	</button>
	<a
		href={item.redeemUrl}
		target="_blank"
		rel="noopener noreferrer"
		title={meta.inGameRedeem ? 'Redeem in-game: Settings → Account → Redemption Code' : `Open ${meta.label} redemption page`}
		aria-label={meta.inGameRedeem ? `Redeem ${item.code} in-game on ${meta.label}` : `Redeem ${item.code} on ${meta.label}`}
		class="zzz-pill zzz-btn-volt px-3.5 py-1.5 text-xs {compactRedeemOnMobile ? 'hidden sm:inline-flex' : ''}"
	>
		<span>{meta.inGameRedeem ? 'In-game' : 'Redeem'}</span>
	</a>
</div>
