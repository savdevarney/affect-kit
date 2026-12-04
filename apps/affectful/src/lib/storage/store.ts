/**
 * The device's store: check-ins and settings in IndexedDB, nowhere else.
 *
 * `EntryStore` is the interface the app talks to, like an Angular service behind an injection
 * token: the pages never touch IndexedDB, so tests (and later, any other store) can swap it.
 * `idb` is a small promise wrapper over IndexedDB's event-based API.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { DEFAULT_SETTINGS, type CheckIn, type Settings } from './types';

export interface EntryStore {
	/** Every check-in, oldest first. */
	all(): Promise<CheckIn[]>;
	get(id: string): Promise<CheckIn | undefined>;
	put(checkIn: CheckIn): Promise<void>;
	delete(id: string): Promise<void>;
	settings(): Promise<Settings>;
	saveSettings(settings: Settings): Promise<void>;
	/** Deletes every check-in and setting on this device. */
	clear(): Promise<void>;
}

interface AffectfulDB extends DBSchema {
	checkins: { key: string; value: CheckIn; indexes: { at: number } };
	settings: { key: 'settings'; value: Settings };
}

const DB_NAME = 'affectful';
// Bump with a new `upgrade` step whenever the stores or indexes change.
const DB_VERSION = 1;

export class IndexedDbEntryStore implements EntryStore {
	private db: Promise<IDBPDatabase<AffectfulDB>>;

	constructor(name = DB_NAME) {
		this.db = openDB<AffectfulDB>(name, DB_VERSION, {
			upgrade(db, oldVersion) {
				if (oldVersion < 1) {
					db.createObjectStore('checkins', { keyPath: 'id' }).createIndex('at', 'at');
					db.createObjectStore('settings');
				}
			},
		});
	}

	async all() {
		return (await this.db).getAllFromIndex('checkins', 'at');
	}

	async get(id: string) {
		return (await this.db).get('checkins', id);
	}

	async put(checkIn: CheckIn) {
		await (await this.db).put('checkins', checkIn);
	}

	async delete(id: string) {
		await (await this.db).delete('checkins', id);
	}

	async settings() {
		return { ...DEFAULT_SETTINGS, ...(await (await this.db).get('settings', 'settings')) };
	}

	async saveSettings(settings: Settings) {
		await (await this.db).put('settings', settings, 'settings');
	}

	async clear() {
		const db = await this.db;
		const tx = db.transaction(['checkins', 'settings'], 'readwrite');
		await Promise.all([tx.objectStore('checkins').clear(), tx.objectStore('settings').clear(), tx.done]);
	}
}
