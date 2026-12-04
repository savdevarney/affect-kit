<!-- A feeling as the app draws it: affect-kit's chipStyle in the word's own color, rings by level. -->
<script lang="ts">
	import { chipStyle, EMOTION_LABELS, wordChipColors } from 'affect-kit/core';

	let { name, level = 1 }: { name: keyof typeof EMOTION_LABELS; level?: 1 | 2 | 3 } = $props();

	const css = $derived.by(() => {
		const { v, a } = EMOTION_LABELS[name];
		const style = chipStyle(level, wordChipColors(v, a, 'light'), 15);
		let spread = 0;
		const rings = style.rings.map((ring) => `0 0 0 ${(spread += ring.width)}px ${ring.kind === 'gap' ? 'var(--card)' : ring.color}`);
		return `background:${style.background};color:${style.color};border:${style.border.width}px solid ${style.border.color};font-weight:${style.fontWeight};box-shadow:${rings.join(',') || 'none'}`;
	});
</script>

<span class="chip" style={css}>{name}</span>

<style>
	.chip {
		display: inline-flex;
		align-items: center;
		min-block-size: 34px;
		padding-inline: 13px;
		border-radius: 999px;
		font-size: 0.875rem;
	}
</style>
