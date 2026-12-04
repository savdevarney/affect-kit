<!--
	"Add Affectful to your home screen" (board AffectfulSite): only in a phone's browser tab, never once
	installed, because on iPhone the home screen is what keeps the log. ✕ hides it for 14 days. On
	Android, Install calls the browser's own prompt (beforeinstallprompt). The dismissal is a per-device
	convenience in localStorage, so a cleared or private browser just shows it again.
-->
<script lang="ts">
	import { strings } from '#lib/strings.ts';

	const KEY = 'affectful:install-banner-hidden-until';
	const DAYS = 14;
	const s = strings.install;

	type InstallPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

	let show = $state(false);
	let platform = $state<'iphone' | 'android'>('iphone');
	let prompt = $state<InstallPrompt | null>(null);

	$effect(() => {
		const installed = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
		const ua = navigator.userAgent;
		const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
		const android = /Android/.test(ua);
		let hiddenUntil = 0;
		try {
			hiddenUntil = Number(localStorage.getItem(KEY) ?? 0);
		} catch {
			// No storage: show it.
		}
		platform = android ? 'android' : 'iphone';
		show = !installed && (iphone || android) && Date.now() > hiddenUntil;

		const onPrompt = (event: Event) => {
			event.preventDefault(); // keep it for our button
			prompt = event as InstallPrompt;
		};
		const onInstalled = () => (show = false);
		addEventListener('beforeinstallprompt', onPrompt);
		addEventListener('appinstalled', onInstalled);
		return () => {
			removeEventListener('beforeinstallprompt', onPrompt);
			removeEventListener('appinstalled', onInstalled);
		};
	});

	function hide() {
		show = false;
		try {
			localStorage.setItem(KEY, String(Date.now() + DAYS * 86_400_000));
		} catch {
			// It just shows again next time.
		}
	}

	async function install() {
		if (!prompt) return;
		await prompt.prompt();
		if ((await prompt.userChoice).outcome === 'accepted') show = false;
		prompt = null;
	}
</script>

{#if show}
	<aside class="banner" aria-labelledby="install-title">
		<div class="text">
			<p id="install-title" class="title">{s.title}</p>
			<p>{platform === 'android' ? s.android : s.iphone}</p>
		</div>
		{#if platform === 'android' && prompt}
			<button type="button" class="install" onclick={install}>{s.button}</button>
		{/if}
		<button type="button" class="close" aria-label={s.close} onclick={hide}>
			<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M5 5l10 10M15 5L5 15" /></svg>
		</button>
	</aside>
{/if}

<style>
	.banner {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		margin-block: 0.5rem 1rem;
		padding: 0.75rem 0.5rem 0.75rem 1rem;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--dots);
	}

	.text {
		flex: 1;

		& p {
			margin: 0;
			font-size: 0.875rem;
			color: var(--ink-soft);
		}

		& .title {
			font-weight: 600;
			color: var(--ink);
		}
	}

	.install {
		min-block-size: 44px;
		padding-inline: 1rem;
		border: 0;
		border-radius: 999px;
		background: var(--ink);
		color: var(--surface);
		font: inherit;
		font-weight: 600;
		cursor: pointer;
	}

	.close {
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		border: 0;
		background: none;
		color: var(--ink-soft);
		cursor: pointer;
	}
</style>
