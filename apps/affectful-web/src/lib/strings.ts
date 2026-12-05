/**
 * Every word on affectful.com, by key (board AffectfulSite). The voice is the
 * app's: plain, second person, nothing about getting better, no streaks, no insights. The promise
 * the log keeps: "Affectful shows what you logged. It doesn't tell you what it means."
 */
export const APP_URL = 'https://app.affectful.com';
export const APP_HOST = 'app.affectful.com';
/** The same helpline link as the app's help sheet. */
export const FIND_HELPLINE = 'https://findahelpline.com';

export const strings = {
	name: 'affectful',
	title: 'Affectful: a feelings notebook',
	description: 'Write down how you feel. Look back at it as you wrote it. Free, no account, and your check-ins stay on your phone.',
	nav: { how: 'How it works', privacy: 'Your privacy', get: 'Get it on your phone' },

	hero: {
		kicker: 'A feelings notebook',
		titleA: 'Write down how you feel.',
		titleB: 'Look back',
		titleC: 'at it as you wrote it.',
		lede: 'Move a face until it looks right, find the words, and add a note about what’s going on. Your check-ins stay on your phone.',
		get: 'Get it on your phone',
		open: 'Open it here',
		small: 'Free. No account. Works offline.',
		shotAlt: 'Moving the face until it looks content, then choosing content, grateful and serene.',
	},

	steps: {
		title: 'Three steps, about a minute',
		face: { title: '1 · The face', body: 'Move it until it looks how you feel.' },
		words: { title: '2 · The words', body: 'The words nearest your face come first, each in its own color. Tap one again for stronger.' },
		note: {
			title: '3 · What’s going on',
			body: 'Write a line or two. When you tap Done, Affectful finds what your note mentions, like sleep or the weather, and you keep what fits.',
		},
	},

	look: {
		title: 'Look back, in your own words',
		body: 'See a day, a week or a month of check-ins. Tap a feeling to see when you named it and what was going on around it. Affectful shows what you logged. It doesn’t tell you what it means.',
		shots: [
			{ src: 'log.webp', caption: 'A day', alt: 'The log for today: one check-in at 8:16 AM, the feeling serene, the area sleep, and the note “Ten minutes of breathing before bed. Slept well.”' },
			{ src: 'weeks.webp', caption: 'A week', alt: 'This week: a row for each feeling and area, with a dot on each day it was logged, sized by how strong it was.' },
			{
				src: 'words.webp',
				caption: 'Feelings and what was going on',
				alt: 'Feelings on the left, areas on the right, and thin curves between a feeling and an area named in the same check-in. Logged together means only that: the same check-in.',
			},
		],
	},

	privacy: {
		title: 'It stays on your phone',
		items: [
			{ title: 'No account', body: 'Nothing to sign up for. Open it and check in.' },
			{ title: 'Your note is read on your phone', body: 'It’s read on your phone to find what it mentions. No server sees it. Unless you turn on Read with Jev, a Labs setting that sends each note to be read and doesn’t keep it.' },
			{ title: 'A copy you keep', body: 'Export your check-ins as a file any time, and bring them back in.' },
			{ title: 'No tracking', body: 'No ads, no analytics, no third-party scripts on this site. In the app, only Read with Jev loads one (Cloudflare’s Turnstile, which checks a request comes from the app), and only once you turn it on.' },
		],
		phone: 'No account. Your note is read on your phone, and isn’t sent anywhere unless you turn on Read with Jev. Export a copy any time. No ads, no analytics.',
	},

	get: {
		title: 'Get it on your phone',
		lede: 'Affectful is a web app, so there’s no app store. Add it to your home screen and it opens like any other app, even offline.',
		iphone: {
			title: 'iPhone',
			steps: [
				['Open ', APP_HOST, ' in Safari.'],
				['Tap Share ', '', 'at the bottom.'],
				['Tap ', 'Add to Home Screen', ', then Add.'],
			],
			keeps: 'On iPhone, adding it to your home screen is what keeps your log. Safari can clear a website’s data if you don’t visit for a while.',
		},
		android: {
			title: 'Android',
			steps: [
				['Open ', APP_HOST, ' in Chrome.'],
				['Tap ', 'Install', ' when it’s offered, or ⋮ › Add to Home screen.'],
				['Tap Install.', '', ''],
			],
		},
		scan: 'Scan with your phone’s camera',
		// On a phone, leading with that phone's steps.
		phoneTitle: 'Add it to your home screen',
		phoneIphone: [
			['Tap ', 'Open Affectful', ' below. It opens in Safari.'],
			['Tap Share, then ', 'Add to Home Screen', '.'],
			['Open it from your home screen from now on. That’s what keeps your log.', '', ''],
		],
		phoneAndroid: [
			['Tap ', 'Open Affectful', ' below. It opens in Chrome.'],
			['Tap ', 'Install', ' when it’s offered, or ⋮ › Add to Home screen.'],
			['Open it from your home screen from now on.', '', ''],
		],
		openApp: 'Open Affectful',
		otherAndroid: 'Using Android?',
		otherIphone: 'Using an iPhone?',
		seeSteps: 'See the steps',
	},

	footer: {
		notMedical: 'Not a medical service. If you need to talk to someone now,',
		findHelpline: 'find a helpline',
		privacy: 'Privacy',
		madeBy: 'Made by Sav DeVarney',
		/** NRC's own acknowledgement form, which its terms ask for in the About page and documentation. */
		credit: {
			before: 'Affectful makes use of the ',
			link: 'NRC Valence-Arousal-Dominance Lexicon',
			after: ', created by Saif M. Mohammad at the National Research Council Canada.',
			href: 'https://saifmohammad.com/WebPages/nrc-vad.html',
		},
	},

	privacyPage: {
		title: 'Your privacy',
		intro: 'Affectful is a notebook that lives on your phone. Here is everything that happens to what you write.',
		sections: [
			{ title: 'What stays on your phone', body: 'Every check-in (your face, your words and your note) is stored in your browser on your device. There is no account and no server that holds your check-ins.' },
			{ title: 'How your note is read', body: 'When you tap Done, Affectful reads your note on your phone to find what it mentions, like sleep or the weather. The note is never sent anywhere to be read. Unless you turn on Read with Jev, a Labs setting that sends each note to be read and doesn’t keep it.' },
			{
				title: 'Read with Jev (Labs, off unless you turn it on)',
				body: 'When it’s on, after you tap Done your note is sent once, through Affectful’s server on Cloudflare, to TypeSafe’s Jev model on Cloudflare Workers AI, which finds what it mentions. Affectful doesn’t log or keep the note, and Cloudflare’s listing says Jev keeps nothing and isn’t trained on it. The check for when you might need help runs on your phone first; if it finds anything, nothing is sent. To limit how often anyone can ask, Affectful’s server counts requests by IP address for a minute, and keeps no log of them.',
			},
			{
				title: 'Cloudflare Turnstile',
				body: 'Read with Jev uses Cloudflare Turnstile to tell people from bots, so that only the app can ask Jev to read. It loads only in the app, only while Read with Jev is on, and never on this site. Cloudflare receives signals from your browser to do this: your IP address, its TLS fingerprint, its User-Agent header, and the app’s site key and address. Cloudflare processes them on Affectful’s behalf to detect bots, and may also use them to improve Turnstile. Turnstile stores nothing on app.affectful.com itself; anything its own frame stores is covered by Cloudflare’s cookie policy. Questions about this processing come to Affectful (below).',
				links: [
					{ label: 'Cloudflare’s Turnstile privacy addendum', href: 'https://www.cloudflare.com/en-gb/turnstile-privacy-policy/' },
					{ label: 'Cloudflare’s cookie policy', href: 'https://www.cloudflare.com/cookie-policy/' },
				],
			},
			{ title: 'Your copy', body: 'Settings › Export downloads every check-in as a file you keep. Import brings it back. Delete everything removes it all from this device.' },
			{ title: 'What we collect', body: 'Nothing about you. No analytics, no ads and no tracking. No third-party scripts on this site; in the app, only Read with Jev loads Cloudflare’s Turnstile, and only once you turn it on (above).' },
			{
				title: 'Questions about your data',
				body: 'Write to privacy@affectful.com, including about what Cloudflare processes for Read with Jev. Your check-ins are only on your device, so Affectful can’t see, export or delete them for you: Settings in the app does all three.',
				links: [{ label: 'privacy@affectful.com', href: 'mailto:privacy@affectful.com' }],
			},
			{ title: 'If you need help', body: 'Affectful is not a medical service. "Talk to someone" in the app lists help lines; opening it is never recorded.' },
		],
	},
} as const;
