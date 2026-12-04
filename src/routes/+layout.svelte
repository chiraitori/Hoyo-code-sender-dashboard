<script lang="ts">
	import '../app.css';
	import { page } from '$app/state';
	import { invalidateAll } from '$app/navigation';
	import type { Snippet } from 'svelte';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();
	let loggingOut = $state(false);

	const navItems = [
		{ href: '/', label: 'Home', match: (p: string) => p === '/' },
		{ href: '/codes', label: 'Codes', match: (p: string) => p.startsWith('/codes') },
		{ href: '/servers', label: 'Servers', match: (p: string) => p.startsWith('/servers') },
		{ href: '/system', label: 'Status', match: (p: string) => p.startsWith('/system') }
	];

	async function handleLogout() {
		loggingOut = true;
		try {
			await fetch('/api/auth/logout', { method: 'POST' });
			await invalidateAll();
			window.location.href = '/';
		} finally {
			loggingOut = false;
		}
	}
</script>

<div class="min-h-dvh flex flex-col">
	<header class="sticky top-0 z-40 bg-[#0e1015]/92 backdrop-blur-md border-b border-white/10">
		<div class="h-[2px] w-full zzz-accent-strip"></div>
		<div class="max-w-7xl mx-auto px-4 md:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
			<a href="/" class="flex items-center gap-3 group">
				<div
					class="w-9 h-9 rounded-xl bg-[#d8ff00] border border-white/25 shadow-sm flex items-center justify-center shrink-0 transition-transform group-hover:scale-105"
				>
					<svg
						width="18"
						height="18"
						viewBox="0 0 24 24"
						fill="none"
						stroke="#08080a"
						stroke-width="2.5"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"
					>
						<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
					</svg>
				</div>
				<div>
					<div class="text-sm md:text-base font-bold tracking-tight text-white leading-none">
						HoYo Code Sender
					</div>
					<div class="text-[11px] text-[#9da3b4] mt-1">
						Genshin, Star Rail, ZZZ &amp; Petit Planet codes for Discord
					</div>
				</div>
			</a>

			<nav class="flex flex-wrap items-center gap-1.5" aria-label="Primary Navigation">
				{#each navItems as item}
					{@const active = item.match(page.url.pathname)}
					<a
						href={item.href}
						aria-current={active ? 'page' : undefined}
						class="px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors {active
							? 'bg-[#d8ff00] text-[#0b0d05]'
							: 'text-[#cfd4e2] hover:text-white hover:bg-white/[0.06]'}"
					>
						{item.label}
					</a>
				{/each}
			</nav>

			<div class="flex items-center gap-2.5">
				{#if data.botStatus}
					<div
						class="hidden xl:flex items-center gap-2 px-3 py-1 rounded-full bg-[#1a1a21] border border-[#31313d] text-xs font-medium"
					>
						<span
							class="w-2 h-2 rounded-full {data.botStatus.online ? 'bg-[#d8ff00] zzz-live-dot' : 'bg-[#ff5d1f]'}"
						></span>
						<span class="text-[#d8d8e4]">
							{data.botStatus.online ? 'Online' : 'Offline'}
						</span>
					</div>
				{/if}

				{#if data.user}
					<div class="flex items-center gap-2">
						<a
							href="/servers"
							class="flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-lg bg-[#161821] border border-white/15 hover:border-[#d8ff00]/60 transition-colors text-xs font-semibold text-white"
						>
							{#if data.user.avatar}
								<img
									src={`https://cdn.discordapp.com/avatars/${data.user.id}/${data.user.avatar}.png?size=64`}
									alt={data.user.username}
									class="w-5 h-5 rounded-full"
								/>
							{:else}
								<span
									class="w-5 h-5 rounded-full bg-[#d8ff00] text-[#08080a] flex items-center justify-center font-bold text-[10px]"
								>
									{data.user.username.slice(0, 1).toUpperCase()}
								</span>
							{/if}
							<span class="max-w-[110px] truncate">{data.user.username}</span>
						</a>
						<button
							type="button"
							onclick={handleLogout}
							disabled={loggingOut}
							class="zzz-pill zzz-btn-dark px-3.5 py-1.5 text-xs"
						>
							{loggingOut ? 'Logging out...' : 'Log out'}
						</button>
					</div>
				{:else}
					<a href="/auth/login" class="zzz-pill zzz-btn-volt px-4 py-1.5 text-xs">
						Log in with Discord
					</a>
				{/if}
			</div>
		</div>
	</header>

	<main class="flex-1 max-w-7xl w-full mx-auto px-4 md:px-6 py-6 md:py-8">
		{#key page.url.pathname}
			<div class="zzz-enter">
				{@render children()}
			</div>
		{/key}
	</main>

	<footer class="border-t border-white/10 bg-[#0e1015] mt-10">
		<div class="max-w-7xl mx-auto px-4 md:px-6 py-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#9da3b4]">
			<div>HoYo Code Sender is not affiliated with HoYoverse.</div>
			<div class="flex flex-wrap items-center gap-4 font-semibold">
				<a href="/codes" class="hover:text-[#d8ff00] transition-colors">Codes</a>
				<a href="/system" class="hover:text-[#d8ff00] transition-colors">Status</a>
				<a href="/privacy" class="hover:text-[#d8ff00] transition-colors">Privacy</a>
				<a href="/terms" class="hover:text-[#d8ff00] transition-colors">Terms</a>
				{#if data.inviteUrl}
					<a
						href={data.inviteUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="text-[#d8ff00] hover:underline"
					>
						Add to Discord
					</a>
				{/if}
			</div>
		</div>
	</footer>
</div>
