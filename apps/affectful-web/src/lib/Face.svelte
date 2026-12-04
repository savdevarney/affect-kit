<!--
	affect-kit's face, drawn on the server from the headless core (facePaths, FACE_STYLE): the same face
	as the app, as plain SVG, with no script. Always an ink glyph. Bare where it illustrates the rater
	(the face never gets a circle in the rater); with `disc`, a captured summary icon on a soft
	disc of the face's own color, with no outline: a circle is only there to hold a color.
-->
<script lang="ts">
	import { FACE_BOX, FACE_PARTS, FACE_STYLE, faceParams, facePaths, faceStroke, faceTier, vaColor } from 'affect-kit/core';

	let { v, a, size = 64, disc = false, label }: { v: number; a: number; size?: number; disc?: boolean; label: string } = $props();

	const paths = $derived(facePaths(faceParams(v, a)));
	const stroke = $derived(faceStroke(size));
	const omit = $derived(new Set(faceTier(size).omit));
</script>

<span class="face" class:disc style:--size="{size}px" style:--tint={vaColor(v, a)} role="img" aria-label={label}>
	<!-- The whole face box, so brows, crow's feet and a wide mouth are never cut off. -->
	<svg viewBox="{FACE_BOX.x} {FACE_BOX.y} {FACE_BOX.width} {FACE_BOX.height}" aria-hidden="true">
		{#each FACE_PARTS.filter((part) => !omit.has(part)) as part (part)}
			<path
				d={paths[part]}
				fill={FACE_STYLE[part].fill ? 'currentColor' : 'none'}
				stroke="currentColor"
				stroke-width={stroke[part]}
				stroke-linecap={FACE_STYLE[part].lineCap}
				stroke-linejoin={FACE_STYLE[part].lineJoin}
			/>
		{/each}
	</svg>
</span>

<style>
	.face {
		display: inline-grid;
		place-items: center;
		flex: none;
		inline-size: var(--size);
		block-size: var(--size);
		color: var(--ink);

		&.disc {
			border-radius: 50%;
			background: color-mix(in srgb, var(--tint) 32%, var(--card));
		}
	}

	svg {
		inline-size: 100%;
		block-size: 100%;
		flex: none;
	}

	/* On a disc: the face box has margins round the glyph, so the box at 108% puts the glyph at about 60% of the disc. */
	.disc {
		overflow: hidden;

		& svg {
			inline-size: 108%;
			block-size: 108%;
		}
	}
</style>
