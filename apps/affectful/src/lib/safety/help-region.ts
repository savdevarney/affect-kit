/**
 * Where a person is, for the help lines only.
 * A PWA can't read the device region. The time zone follows where the device is, so it goes first;
 * the locale is a language setting ("en-GB" in Ohio), so it's used only when the time zone says
 * nothing (UTC). With neither, it's `unsure`, and the sheet shows the US lines plus "Outside the US?".
 * "Find a helpline near you" shows everywhere. Read when help opens; kept nowhere, logged nowhere.
 *
 *   us, ca      988 and 911 (Canada's 988 is the 9-8-8 Suicide Crisis Helpline, since Nov 2023)
 *   elsewhere   a helpline near you and the local emergency number
 *   unsure      both
 */
export type HelpRegion = 'us' | 'ca' | 'elsewhere' | 'unsure';

// IANA zones, canonical names and the common aliases. Not exhaustive for tiny zones; a miss falls
// back to the locale, then to `unsure`, which still shows 988 and 911.
const US_ZONES = new Set([
	'America/New_York', 'America/Detroit', 'America/Chicago', 'America/Menominee', 'America/Denver', 'America/Boise', 'America/Phoenix',
	'America/Los_Angeles', 'America/Anchorage', 'America/Juneau', 'America/Sitka', 'America/Metlakatla', 'America/Yakutat', 'America/Nome',
	'America/Adak', 'Pacific/Honolulu', 'America/Puerto_Rico', 'Pacific/Guam', 'Pacific/Saipan', 'Pacific/Pago_Pago', 'America/St_Thomas',
	'US/Eastern', 'US/Central', 'US/Mountain', 'US/Pacific', 'US/Alaska', 'US/Hawaii', 'US/Arizona', 'US/Michigan', 'US/East-Indiana',
]);
const US_PREFIXES = ['America/Indiana/', 'America/Kentucky/', 'America/North_Dakota/'];
const CA_ZONES = new Set([
	'America/St_Johns', 'America/Halifax', 'America/Glace_Bay', 'America/Moncton', 'America/Goose_Bay', 'America/Toronto', 'America/Montreal',
	'America/Nipigon', 'America/Thunder_Bay', 'America/Iqaluit', 'America/Pangnirtung', 'America/Atikokan', 'America/Winnipeg',
	'America/Rainy_River', 'America/Resolute', 'America/Rankin_Inlet', 'America/Regina', 'America/Swift_Current', 'America/Edmonton',
	'America/Cambridge_Bay', 'America/Yellowknife', 'America/Inuvik', 'America/Creston', 'America/Dawson_Creek', 'America/Fort_Nelson',
	'America/Whitehorse', 'America/Dawson', 'America/Vancouver', 'America/Blanc-Sablon',
	'Canada/Atlantic', 'Canada/Central', 'Canada/Eastern', 'Canada/Mountain', 'Canada/Newfoundland', 'Canada/Pacific', 'Canada/Saskatchewan', 'Canada/Yukon',
]);

/** The region a time zone places the device in, or null when the zone says nothing about a place (UTC). */
export function helpRegionOfTimeZone(zone: string | null | undefined): HelpRegion | null {
	if (!zone || /^(?:UTC|GMT|Etc\/|Factory$)/.test(zone)) return null;
	if (US_ZONES.has(zone) || US_PREFIXES.some((prefix) => zone.startsWith(prefix))) return 'us';
	if (CA_ZONES.has(zone)) return 'ca';
	return zone.includes('/') ? 'elsewhere' : null;
}

/** "en-US", "en_US" and "en-Latn-US" are the US; "fr-CA" is Canada; "de-DE" is elsewhere; "en" and "" are unsure. */
export function helpRegionOfLocale(tag: string | null | undefined): HelpRegion {
	const region = (tag ?? '')
		.split(/[-_]/)
		.slice(1)
		.find((part) => /^[A-Za-z]{2}$/.test(part))
		?.toUpperCase();
	if (region === undefined) return 'unsure';
	return region === 'US' ? 'us' : region === 'CA' ? 'ca' : 'elsewhere';
}

export function helpRegionOf(timeZone: string | null | undefined, locale: string | null | undefined): HelpRegion {
	return helpRegionOfTimeZone(timeZone) ?? helpRegionOfLocale(locale);
}

/** The browser's own time zone and locale, read when asked. */
export function browserHelpRegion(): HelpRegion {
	try {
		return helpRegionOf(Intl.DateTimeFormat().resolvedOptions().timeZone, navigator.language);
	} catch {
		return 'unsure';
	}
}

/** Whether 988 and 911 apply. */
export const has988 = (region: HelpRegion) => region !== 'elsewhere';

/**
 * Whether this device can place a call from a tel: link: a phone-like pointer (touch, no hover).
 * On a laptop, tel: and sms: buttons do nothing, so the sheet shows the words "Call or text 988
 * from your phone" instead.
 */
export function canCall(): boolean {
	try {
		return matchMedia('(pointer: coarse) and (hover: none)').matches;
	} catch {
		return false;
	}
}
