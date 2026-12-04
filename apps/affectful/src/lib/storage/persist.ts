/**
 * Asking the browser to keep Affectful's storage. Safari can clear a website's storage after about
 * seven days without a visit; a web app added to the home screen is exempt, and a granted
 * `persist()` keeps it on other browsers. Export stays the backup either way.
 */

/** Whether the browser has promised to keep this site's storage. */
export async function isKept(): Promise<boolean> {
	try {
		return (await navigator.storage?.persisted?.()) ?? false;
	} catch {
		return false;
	}
}

/** Ask once it matters: after the first saved check-in. Quiet; the answer shows in Settings. */
export async function askToKeep(): Promise<boolean> {
	try {
		if (await isKept()) return true;
		return (await navigator.storage?.persist?.()) ?? false;
	} catch {
		return false;
	}
}
