// Everything the install banner asks of the browser, as one service: whether the app is already on
// the home screen, which phone this is, the 14-day "not now", and Android's install prompt. Like an
// Angular service wrapping window APIs, so the banner stays a pure component and a test can stand in
// for the phone. Nothing here leaves the device; the dismissal is a localStorage convenience.
import { Context, Effect, Layer, Ref, Schema, Stream } from 'effect';

export const Platform = Schema.Literals(['iphone', 'android']);
export type Platform = typeof Platform.Type;

export const InstallState = Schema.Struct({ show: Schema.Boolean, platform: Platform });
export type InstallState = typeof InstallState.Type;

export const InstallOutcome = Schema.Literals(['accepted', 'dismissed', 'unavailable']);
export type InstallOutcome = typeof InstallOutcome.Type;

/** What the browser can say after the page loads. */
export type InstallEvent = 'promptable' | 'installed';

const KEY = 'affectful:install-banner-hidden-until';
const HIDE_DAYS = 14;

type DeferredPrompt = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> };

export class InstallPrompt extends Context.Service<
	InstallPrompt,
	{
		/** Show it only in a phone's browser tab, never once installed, and not while "not now" lasts. */
		readonly state: Effect.Effect<InstallState>;
		/** Android offering its install prompt, and the app getting installed. */
		readonly events: Stream.Stream<InstallEvent>;
		/** "Not now": hidden on this device for 14 days. */
		readonly hide: Effect.Effect<void>;
		/** Android's own install prompt, if the browser offered one. */
		readonly install: Effect.Effect<InstallOutcome>;
	}
>()('affectful/InstallPrompt') {
	static readonly layerBrowser = Layer.effect(
		InstallPrompt,
		Effect.sync(() => {
			// The browser hands over its prompt once, in an event; it's kept here for the Install button.
			let deferred: DeferredPrompt | null = null;

			const readHiddenUntil = () => {
				try {
					return Number(localStorage.getItem(KEY) ?? 0);
				} catch {
					return 0; // No storage: show it.
				}
			};

			// Built when the layer is, which the prerender also does, so window is only touched once a
			// stream runs, in the browser.
			const promptable = Stream.suspend(() => Stream.fromEventListener<Event>(window, 'beforeinstallprompt')).pipe(
				Stream.tap((event) =>
					Effect.sync(() => {
						event.preventDefault(); // keep it for our button
						deferred = event as DeferredPrompt;
					}),
				),
				Stream.as<InstallEvent>('promptable'),
			);
			const installed = Stream.suspend(() => Stream.fromEventListener(window, 'appinstalled')).pipe(Stream.as<InstallEvent>('installed'));

			return InstallPrompt.of({
				state: Effect.sync(() => {
					const installedAlready = matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
					const ua = navigator.userAgent;
					const iphone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
					const android = /Android/.test(ua);
					return { show: !installedAlready && (iphone || android) && Date.now() > readHiddenUntil(), platform: android ? 'android' : 'iphone' };
				}),
				events: Stream.merge(promptable, installed),
				hide: Effect.sync(() => {
					try {
						localStorage.setItem(KEY, String(Date.now() + HIDE_DAYS * 86_400_000));
					} catch {
						// It just shows again next time.
					}
				}),
				install: Effect.suspend(() => {
					const prompt = deferred;
					if (prompt === null) return Effect.succeed<InstallOutcome>('unavailable');
					deferred = null;
					return Effect.promise(async () => {
						await prompt.prompt();
						return (await prompt.userChoice).outcome === 'accepted' ? 'accepted' : 'dismissed';
					});
				}),
			});
		}),
	);

	/** A phone for tests: what it reports, the events it sends, and a record of each hide. */
	static layerMemory({ state, events = [], outcome = 'accepted' }: { state: InstallState; events?: ReadonlyArray<InstallEvent>; outcome?: InstallOutcome }) {
		return Layer.effect(
			InstallPrompt,
			Effect.gen(function* () {
				const hidden = yield* Ref.make(false);
				return InstallPrompt.of({
					state: Ref.get(hidden).pipe(Effect.map((h) => ({ ...state, show: state.show && !h }))),
					events: Stream.fromIterable(events),
					hide: Ref.set(hidden, true),
					install: Effect.succeed(outcome),
				});
			}),
		);
	}
}
