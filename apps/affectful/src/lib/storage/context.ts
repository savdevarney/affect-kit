/**
 * The store, provided once by the root layout and read by any page: Svelte's context is the
 * Angular provider here. A test or a story can provide a different `EntryStore`.
 */
import { createContext } from 'svelte';
import type { EntryStore } from './store';

export const [getStore, setStore] = createContext<EntryStore>();
