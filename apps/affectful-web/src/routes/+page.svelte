<!--
	affectful.com (board AffectfulSite): the hero with the app's step 2 drawn from demo data, the three
	steps, looking back, privacy, and getting it on your phone. No screenshots of real check-ins.
-->
<script lang="ts">
	import { strings, APP_URL } from '#lib/strings.ts';
	import Face from '#lib/Face.svelte';
	import Chip from '#lib/Chip.svelte';
	import GetIt from '#lib/GetIt.svelte';

	const h = strings.hero;
	const st = strings.steps;
</script>

<div class="page">
<section class="hero">
	<div class="words">
		<p class="small-caps">{h.kicker}</p>
		<h1>{h.titleA}<br /><em>{h.titleB}</em> {h.titleC}</h1>
		<p class="lede">{h.lede}</p>
		<div class="ctas">
			<a class="primary" href="#get">{h.get}</a>
			<a class="secondary" href={APP_URL}>{h.open}</a>
		</div>
		<p class="small">{h.small}</p>
	</div>

	<!-- The rater in motion, captured from the app with demo data (no one's real check-ins). It plays
	     once, under 5 s, and stops on the words; with reduced motion, its last frame. -->
	<figure class="shot hero-shot">
		<picture>
			<source srcset="/screens/rater-still.webp" media="(prefers-reduced-motion: reduce)" />
			<img src="/screens/rater.webp" width="585" height="1266" alt={h.shotAlt} fetchpriority="high" />
		</picture>
	</figure>
</section>

<section id="how" class="band">
	<h2>{st.title}</h2>
	<div class="three">
		<article>
			<div class="art face-art"><Face v={0.55} a={-0.35} size={150} label="pleasant, calm" /></div>
			<h3>{st.face.title}</h3>
			<p>{st.face.body}</p>
		</article>
		<article>
			<div class="art chips"><Chip name="content" level={2} /><Chip name="calm" /><Chip name="grateful" /><Chip name="tired" /></div>
			<h3>{st.words.title}</h3>
			<p>{st.words.body}</p>
		</article>
		<article>
			<div class="art"><p class="quote small-quote">Walked to lunch with the team. <span class="lit">Slept well</span> for once.</p><div class="tabs"><span>sleep ✕</span></div></div>
			<h3>{st.note.title}</h3>
			<p>{st.note.body}</p>
		</article>
	</div>
</section>

<section class="band look">
	<h2>{strings.look.title}</h2>
	<p class="lede">{strings.look.body}</p>
	<!-- The real views, from demo data: three in a row, or a snap-scrolling row on a phone. -->
	<ul class="shots">
		{#each strings.look.shots as shot (shot.src)}
			<li>
				<figure class="shot">
					<img src="/screens/{shot.src}" width="585" height="1266" alt={shot.alt} loading="lazy" />
					<figcaption class="small-caps">{shot.caption}</figcaption>
				</figure>
			</li>
		{/each}
	</ul>
</section>

<section id="privacy" class="band">
	<h2>{strings.privacy.title}</h2>
	<ul class="four">
		{#each strings.privacy.items as item (item.title)}
			<li>
				<h3>{item.title}</h3>
				<p>{item.body}</p>
			</li>
		{/each}
	</ul>
</section>

<section id="get" class="band">
	<h2>{strings.get.title}</h2>
	<p class="lede">{strings.get.lede}</p>
	<GetIt />
</section>
</div>

<style>
	/* On a phone the page leads with getting it: the steps come straight after the hero (board). */
	.page {
		display: flex;
		flex-direction: column;

		@media (width < 48rem) {
			& > :global(section) {
				order: 2;
			}

			& > .hero {
				order: 0;
			}

			& > #get {
				order: 1;
			}
		}
	}

	.hero {
		display: grid;
		grid-template-columns: 1.1fr 0.9fr;
		gap: 3rem;
		align-items: center;
		padding-block: 3rem 2rem;

		@media (width < 56rem) {
			grid-template-columns: 1fr;
			padding-block-start: 1.5rem;
		}
	}

	h1 {
		margin-block: 0.5rem 1rem;
		font-size: clamp(2.5rem, 5vw + 1rem, 4.25rem);

		& em {
			font-style: italic;
		}
	}

	h2 {
		margin-block: 0 1rem;
		font-size: clamp(1.75rem, 3vw + 1rem, 2.5rem);
	}

	h3 {
		margin-block: 1rem 0.25rem;
		font-family: var(--sans);
		font-size: 1.0625rem;
		font-weight: 700;
	}

	.lede {
		max-inline-size: 38rem;
		font-size: 1.125rem;
		color: var(--ink-soft);
	}

	.ctas {
		display: flex;
		flex-wrap: wrap;
		gap: 0.75rem;
		margin-block-start: 1.5rem;
	}

	.primary,
	.secondary {
		display: inline-grid;
		place-items: center;
		min-block-size: 52px;
		padding-inline: 1.5rem;
		border-radius: 999px;
		font-weight: 600;
		text-decoration: none;
	}

	.primary {
		background: var(--ink);
		color: var(--surface);
	}

	.secondary {
		box-shadow: inset 0 0 0 1.5px var(--ink);
		color: var(--ink);
	}

	.small {
		font-size: 0.875rem;
		color: var(--ink-3);
	}

	/* A real screen from the app, on a rounded paper card (no device chrome). */
	.shot {
		margin: 0;

		& img {
			display: block;
			inline-size: 100%;
			block-size: auto;
			border-radius: 28px;
			background: var(--surface);
			box-shadow:
				inset 0 0 0 1px var(--line),
				0 12px 32px color-mix(in srgb, var(--ink) 12%, transparent);
		}

		& figcaption {
			margin-block-start: 0.75rem;
			text-align: center;
			color: var(--ink-soft);
		}
	}

	.hero-shot {
		justify-self: center;
		inline-size: min(100%, 320px);
	}

	/* Look back: three in a row; on a phone, a snap-scrolling row, one screen and a peek. */
	.shots {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 1.5rem;
		margin: 2rem 0 0;
		padding: 0;
		list-style: none;
	}

	@media (width < 640px) {
		.shots {
			display: flex;
			gap: 1rem;
			margin-inline: calc(-1 * var(--gutter, 16px));
			padding-inline: var(--gutter, 16px);
			overflow-x: auto;
			scroll-snap-type: x mandatory;
			scrollbar-width: none;

			& li {
				flex: 0 0 78%;
				scroll-snap-align: center;
			}
		}
	}

	.quote {
		margin: 0;
		padding: 14px 16px;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		font-family: var(--serif);
		font-variation-settings: var(--soft);
		font-weight: 300;
		font-size: 1.0625rem;
		line-height: 1.55;
	}

	.lit {
		text-decoration: underline dotted var(--underline) 2px;
		text-underline-offset: 5px;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 14px 10px;
		padding: 6px;
	}

	.tabs {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;

		& span {
			padding: 6px 10px;
			border-radius: 8px;
			background: var(--card);
			box-shadow: inset 0 0 0 1px var(--dots);
			font-size: 0.875rem;
		}
	}

	.band {
		padding-block: 3rem;
		border-block-start: 1px solid var(--line);
	}

	.three {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 2rem;

		@media (width < 56rem) {
			grid-template-columns: 1fr;
		}

		& p {
			margin: 0;
			color: var(--ink-soft);
		}
	}

	.art {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px;
		min-block-size: 8rem;
		padding: 1rem;
		border-radius: 12px;
		background: var(--card);
		box-shadow: inset 0 0 0 1px var(--line);
		box-shadow: inset 0 0 0 1px var(--line);
	}

	.face-art {
		justify-content: center;
	}

	.small-quote {
		padding: 0;
		background: none;
		box-shadow: none;
		font-size: 1rem;
	}

	.four {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr));
		gap: 1.5rem;
		margin: 0;
		padding: 0;
		list-style: none;

		& p {
			margin: 0;
			color: var(--ink-soft);
		}
	}
</style>
