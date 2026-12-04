// Every page is a static shell, built once, that renders in the browser: the entries are in
// IndexedDB, which only the browser can read. Like an Angular app served as static files,
// except each route also gets its own HTML file so a reload or an offline open works.
export const prerender = true;
export const ssr = false;
