<!--
	A face in history: an ink glyph on a soft disc of the face's own color, the glyph about 60% of it
	and never cut off. No outline, anywhere (a ring reads cartoon); a circle is only there to hold
	a color. affect-kit's face picks its own small-size tiers and strokes.
-->
<script lang="ts">
	import 'affect-kit/face';
	import { describeFace, vaColor } from 'affect-kit/core';

	let { face, size = 44, decorative = false }: { face: { v: number; a: number }; size?: number; /** Beside words that carry its meaning (the log's margin): hidden from screen readers. */ decorative?: boolean } = $props();
</script>

<span
	class="disc"
	role={decorative ? undefined : 'img'}
	aria-label={decorative ? undefined : describeFace(face.v, face.a)}
	aria-hidden={decorative ? 'true' : undefined}
	style:--size="{size}px"
	style:--tint={vaColor(face.v, face.a)}
>
	<affect-kit-face v={face.v} a={face.a} animated="false" theme="auto"></affect-kit-face>
</span>

<style>
	.disc {
		display: flex;
		align-items: center;
		justify-content: center;
		flex: none;
		inline-size: var(--size);
		block-size: var(--size);
		overflow: hidden;
		border-radius: 50%;
		background: color-mix(in srgb, var(--tint) 32%, var(--card));
	}

	/* The face's drawing box has margins round the glyph, so the element at 108% of the disc puts the
	   glyph at about 60% of it, with room round it. At 44 px the crow's feet drop out, by design. */
	affect-kit-face {
		display: block;
		inline-size: 108%;
		block-size: 108%;
		flex: none;
	}
</style>
