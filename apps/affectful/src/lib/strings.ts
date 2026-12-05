/**
 * Every word a person reads in Affectful, by key.
 *
 * Voice: plain, second person, short. Describe,
 * never interpret. No praise, no exclamation marks. Never in the app's own voice: pattern, trend,
 * because, insight, score, wellness, streak, missed, improving, better, worse, "at play", "you
 * seem", "should", "try". The person's own words are quoted in their history: that's the record.
 *
 * The help and crisis words (`help`, `crisis`) change only with care, and with the crisis set
 * still passing. On those screens: never counsel, diagnose or interpret, never quote what someone wrote, never say
 * the app noticed anything, never alarm, and never claim the app detects a crisis.
 */
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export const strings = {
	app: {
		name: 'Affectful',
		description: 'A quiet place to check in with how you feel. Your check-ins stay on this device.',
	},

	nav: {
		log: 'Log',
		weeks: 'Weeks',
		month: 'Month',
		words: 'Words',
		checkIn: 'Check in',
		settings: 'Settings',
	},

	checkin: {
		step: (n: 1 | 2) => `${n} of 2`,
		close: 'Close',
		step1: {
			title: 'How are you?',
			hint: 'Move the face until it looks how you feel.',
			wordsTitle: 'Which words fit?',
			wordsHint: 'Tap again for stronger. Nearest your face first.',
			cap: 'Up to five words. Tap a chosen word to change it.',
			next: 'Next',
			justANote: 'Just a note ›',
		},
		step2: {
			/** After step 1 chose words: "this" is the face and words above the field. */
			promptWithFeeling: 'What’s going on around this?',
			/** When step 1 was skipped. */
			promptNoFeeling: 'What’s going on?',
			fieldLabel: 'Your note',
			done: 'Done',
			save: 'Save',
			skip: 'Skip',
			tapToEdit: 'Tap to edit',
			heardTitle: 'Here’s what you said',
			privacy: 'Read on this device. Your note isn’t sent anywhere.',
			/** Where the chips go, while Done waits for Jev. No spinner. */
			reading: 'Reading…',
			addHowYouFeel: 'Add how you feel ›',
			changeFace: 'Change your face and words',
			noteOnlyTitle: 'Just a note',
			/** Under the rater sheet's title (board SeqNoteInvite). */
			noteKept: 'Your note is kept underneath.',
		},
		/**
		 * An area's shown name, where it differs from its id. The id stays HealthKit's (`partner` is
		 * `.partner`), so the Health export and stored check-ins never change.
		 */
		areaLabels: { partner: 'relationship' } as Record<string, string>,
		collection: {
			label: 'What you logged',
			addWord: 'Add a word',
			/** The full list's title. Placeholder until a replacement for "at play" is chosen. */
			addArea: 'Add what’s going on',
			tapForStronger: (name: string, level: string) => `${name}, ${level}. Tap for stronger`,
			remove: (name: string) => `Remove ${name}`,
			takeOff: (name: string) => `Take off ${name}`,
			offered: (name: string) => `${name}, offered from your note. Tap to add`,
		},
		why: {
			fromYourNote: 'From your note',
			/** Who read it, under the area: the person can see what sent their note. */
			readOnDevice: 'From your note, read on this device.',
			readByJev: 'From your note, read by Jev.',
			/** The last line for a kept unchecked Labs area: what was measured, rounded down. */
			unchecked: (p: number) => `Not checked yet. On our test notes it was right about ${p} times in 100.`,
			/** Last line of the sheet, matched to the chip's state. */
			kept: 'Kept because your note mentions it. Take it off if it doesn’t fit.',
			offered: 'Offered because your note says it. Nothing is added unless you tap Add.',
			keep: 'Keep',
			takeOff: 'Take off',
			add: 'Add',
			notNow: 'Not now',
			/** What each area covers, shown in its sheet. Fill per area. */
			areaCovers: {
				sleep: 'How you slept, naps and rest.',
				work: 'Your job, colleagues and deadlines.',
				partner: 'A partner, an ex, or a relationship and how it’s going.',
				family: 'Family, near and far.',
				friends: 'Friends and time with them.',
				weather: 'The weather and the season.',
				money: 'Money, bills and spending.',
				health: 'Your health, care and appointments.',
				fitness: 'Exercise, movement and sport.',
				'self-care': 'Time and care for yourself.',
				travel: 'Trips, commutes and being away.',
				tasks: 'Chores, errands and to-dos.',
				education: 'School, classes and learning.',
				hobbies: 'Things you do for enjoyment.',
				community: 'Your neighbourhood and groups.',
				'current events': 'The news and the wider world.',
				dating: 'Dating and meeting people.',
				identity: 'Who you are and how you see yourself.',
				spirituality: 'Faith, meaning and practice.',
				nature: 'Being outdoors: parks, trails, water, gardens, wildlife and the sky.',
			},
		},
		/** Where a saved chip came from, in its sheet in history. */
		source: {
			rater: 'You chose this.',
			note: 'From your note.',
			noteJev: 'From your note (read by Jev).',
			noteJevUnchecked: 'From your note (read by Jev, not checked yet).',
			picker: 'You added this.',
			learn: 'Added from Learn.',
		},
		undo: {
			removed: (name: string) => `Removed ${name}.`,
			removedLastWord: 'Removed. Your face goes with your last word.',
			tookOff: (name: string) => `Took off ${name}.`,
			notAdding: (name: string) => `Not adding ${name}.`,
			undo: 'Undo',
		},
		saved: 'Saved.',
		saveFailed: 'Couldn’t save on this device. Your check-in is still here; try Save again.',
	},

	log: {
		title: 'Log',
		today: 'Today',
		count: (n: number) => plural(n, 'check-in', 'check-ins'),
		none: 'No check-ins',
		note: 'Note',
		more: 'more',
		chipHint: 'Tap a feeling or an area to see it over time.',
		earlierWeek: 'Earlier week',
		laterWeek: 'Later week',
		firstRun: 'Nothing here yet. Your check-ins will appear here, as you saved them.',
		open: (time: string) => `${time} check-in. Open`,
		edit: 'Edit',
		editAt: (time: string) => `Edit the ${time} check-in`,
		savedAt: (time: string) => `Saved at ${time}. Shown as you saved it.`,
	},

	/** The banner in a phone's browser tab, never once installed (board AffectfulSite). */
	install: {
		title: 'Add Affectful to your home screen',
		iphone: 'It keeps your log on this phone. Tap Share, then Add to Home Screen.',
		android: 'It keeps your log on this phone.',
		button: 'Install',
		close: 'Not now',
	},

	/** One saved check-in: editing and deleting it. */
	entry: {
		edit: 'Edit',
		delete: 'Delete',
		deleteConfirm: 'Delete this check-in? This can’t be undone.',
		deleteYes: 'Delete',
		deleteNo: 'Keep',
		edited: 'Edited',
		save: 'Save changes',
	},

	/** P2, one feeling over time. */
	feeling: {
		back: 'Log',
		period: 'Last 6 weeks',
		named: (n: number, total: number, days: number, ofDays: number) =>
			`Named in ${n} of ${total} check-ins, on ${days} of the ${ofDays} days you checked in.`,
		levels: (a: number, b: number, c: number) => `a little ${a} · clearly ${b} · strongly ${c}`,
		stripCaption: 'Dot size is how strong it was that day, at most. Grey: you checked in without it. Blank: no check-in.',
		withAreas: 'What was going on with it',
		countsNote: 'Counts of check-ins with both. Tap one to see them.',
		inYourWords: 'In your words',
		alongside: 'Felt alongside it',
	},

	/** P1, one area over time. */
	area: {
		mentioned: (n: number, total: number, days: number, ofDays: number) =>
			`Mentioned in ${n} of ${total} check-ins, on ${days} of the ${ofDays} days you checked in.`,
		stripKey: { mentioned: 'mentioned', without: 'a check-in, not this', blank: 'blank: no check-in' },
		withFeelings: 'Feelings logged with it',
		together: 'Counts of check-ins with both. Logged together means only that: the same check-in.',
		inYourWords: 'In your words',
		latest: 'Latest check-ins with it',
		seeAll: (n: number) => `See all ${n}`,
	},

	/** P3, both together. */
	pair: {
		and: 'and',
		headline: (n: number) => `${plural(n, 'check-in', 'check-ins')} with both`,
		context: (total: number, days: number, ofDays: number) => `Of ${total} check-ins, on ${days} of the ${ofDays} days you checked in.`,
		stripCaption: 'A dot: a check-in with both that day. Grey: a check-in without both. Blank: no check-in.',
		list: 'The check-ins',
		footnote: 'Logged together means only that: the same check-in. It says nothing about why.',
	},

	views: {
		table: 'Table',
		chart: 'Chart',
		growing: 'This fills in as you check in.',
		/** A strip day as text, for its title and table view. */
		strip: {
			blank: 'no check-in',
			without: 'checked in, not this',
			with: 'logged',
			level: (level: string) => `logged, ${level}`,
		},
		weeks: {
			title: 'Weeks',
			thisWeek: 'This week',
			caption: 'A dot is a feeling that day, sized by how strong it was at most.',
			compare: 'Compare with last week ›',
			hideCompare: 'Hide last week',
			lastWeek: 'last week',
			checkedIn: 'checked in',
			noCheckIn: 'no check-in',
			yourWord: 'your own word',
		},
		/** Month (board WeeksMonth): the current month in focus, earlier months and the year on request. */
		month: {
			title: 'Month',
			caption: 'Each day holds the colours of the feelings you named, in the order you logged them.',
			namedMost: 'Named most this month',
			earlier: 'Earlier months ›',
			hideEarlier: 'Hide earlier months',
			wholeYear: 'The whole year ›',
			backTo: (month: string) => `Back to ${month}`,
			noCheckIn: 'no check-in',
			/** A check-in that named no feeling, as its slice is read aloud. */
			noWords: 'a check-in with no feeling named',
		},
		edges: {
			title: 'Feelings and what was going on',
			caption: 'A line joins a feeling and an area logged in the same check-in. Darker means more check-ins had both. Tap either side.',
			showAll: (n: number) => `Show all ${n} feelings`,
			showFewer: 'Show fewer',
			pick: 'Tap a feeling or an area',
			loggedWith: (name: string) => `${name}, logged with`,
			withFeelings: (name: string) => `${name}, with these feelings`,
		},
	},

	/** Settings › Check-in. */
	settingsCheckin: {
		title: 'Check-in',
		suggest: 'Suggest from my notes',
		suggestLine: 'Reads your note on this device for what it mentions, after you tap Done. Off: nothing is read, and you can still add by hand.',
		modelLine: 'Reads on this device with a small model (about 35 MB, downloaded once).',
		jev: 'Read with Jev (Labs)',
		jevUnchecked: 'Also suggest what isn’t checked yet (Labs)',
		jevUncheckedLine: 'Adds areas we’re still testing. They’re right less often, so take off any that don’t fit.',
		jevLine: 'After you tap Done, your note is sent through Affectful to Cloudflare, which runs TypeSafe’s Jev model to find what it mentions. Affectful keeps nothing, and Cloudflare’s listing says Jev keeps nothing and isn’t trained on it. The check for when you might need help runs on your phone first. If it finds anything, nothing is sent. Off: your note stays on this device.',
		notSuggested: 'Not suggested for you',
		notSuggestedLine: 'Things you took off twice from the same words. They won’t be suggested from those words again, or from longer ones that include them.',
		pairRow: (name: string, phrase: string) => `${name}, from “${phrase}”`,
		suggestAgain: 'Suggest again',
	},

	/** "Talk to someone": on every screen where a person writes, at the rater's foot, and in Settings. */
	help: {
		link: 'Talk to someone ›',
		linkLabel: 'Talk to someone, opens help lines',
		backToNote: 'Back to your note',
		back: 'Back',
		headline: "If you'd like to talk to someone, a person is there any time.",
		/** The US, and an unknown region. */
		us: {
			lifeline: '988 Suicide & Crisis Lifeline, any time, free and confidential',
			call: 'Call 988',
			text: 'Text 988',
			/** A device that can't call (a laptop): the words, then the chat link. */
			callOrText: 'Call or text 988 from your phone',
			chat: 'or chat at 988lifeline.org ›',
		},
		/** Canada: 9-8-8, the Suicide Crisis Helpline. No chat line. */
		ca: {
			lifeline: '9-8-8: Suicide Crisis Helpline, any time, free',
			call: 'Call 9-8-8',
			text: 'Text 9-8-8',
			/** A device that can't call, in Canada. */
			callOrText: 'Call or text 9-8-8 from your phone.',
		},
		findHelpline: 'Find a helpline near you ›',
		/** An unknown region: under the 988 lines. */
		outsideUs: 'Outside the US? Find a helpline near you ›',
		/** The US and Canada. */
		danger911: 'In danger right now? Call 911.',
		dangerElsewhere: 'In danger right now? Call your local emergency number.',
		dangerUnsure: 'In danger right now? Call 911 in the US and Canada, or your local emergency number.',
	},

	/** After saving a note: screens A and B, and the medical form of the prominent level. All keep "Talk to someone ›". */
	crisis: {
		saved: 'Saved.',
		aTitle: "You don't have to handle this alone.",
		aEase: 'Feelings like this can ease, and people can help.',
		aBody: "Right now, talking with a person can help. If you're thinking about hurting yourself, or you don't feel safe, please reach someone now.",
		/** US only: 741741 is the US number. */
		crisisTextLine: 'Crisis Text Line: text HOME to 741741',
		outsideCa: 'Outside Canada? Find a helpline near you ›',
		/**
		 * Screen B and the medical form, after "Saved.". The US, Canada and an unknown region get this line
		 * and [Call 911]; a known country elsewhere gets `medicalElsewhere`, no call button (there's no
		 * number to dial for them), and "Find a helpline near you ›".
		 */
		medical: 'If you have chest pain, trouble breathing, or feel faint, call 911 now (outside the US, your local emergency number).',
		medicalElsewhere: 'If you have chest pain, trouble breathing, or feel faint, call your local emergency number now.',
		call911: 'Call 911',
		/** After a possible note: the filled button beside Done. */
		talk: 'Talk to someone',
		done: 'Done',
	},

	settings: {
		title: 'Settings',
		/** Whether the browser keeps Affectful's storage. */
		kept: 'Kept on this device',
		mayClear: "Your browser may clear this if you don't open Affectful for a while. Add it to your home screen to keep it.",
		dataTitle: 'Your data',
		dataLine: 'Everything you write stays on this device. Nothing is sent anywhere.',
		dataLineJev: 'Your check-ins stay on this device. While Read with Jev is on, each note is sent once after Done to be read, and isn’t kept. Nothing else is sent.',
		export: 'Export',
		exportLine: 'Download every check-in as a file you keep.',
		import: 'Import',
		importLine: 'Add check-ins from an exported file. Ones already here keep their latest version.',
		imported: (added: number, updated: number) => `Imported. ${added} added, ${updated} updated.`,
		importFailed: {
			'not-json': "That file isn't an Affectful export.",
			'not-affectful': "That file isn't an Affectful export.",
			'newer-format': 'That file is from a newer Affectful. Update this one, then try again.',
			invalid: "Part of that file couldn't be read, so nothing was imported.",
		},
		delete: 'Delete everything',
		deleteLine: 'Removes every check-in and setting from this device. Export first to keep a copy.',
		deleteConfirm: 'Delete every check-in on this device? This can’t be undone.',
		deleteYes: 'Delete everything',
		deleteNo: 'Keep',
		deleted: 'Deleted.',
		/** NRC's own acknowledgement form, which its terms ask for in the About page and documentation. */
		credit: {
			before: 'Affectful makes use of the ',
			link: 'NRC Valence-Arousal-Dominance Lexicon',
			after: ', created by Saif M. Mohammad at the National Research Council Canada.',
			href: 'https://saifmohammad.com/WebPages/nrc-vad.html',
		},
	},
} as const;

/** Where the help lines lead. tel: and sms: work offline, and 988 is the number in the US and Canada. */
export const HELP_URLS = {
	call988: 'tel:988',
	text988: 'sms:988',
	call911: 'tel:911',
	chat988: 'https://988lifeline.org',
	findHelpline: 'https://findahelpline.com',
} as const;
