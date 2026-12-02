/**
 * Resolves a file from /public against the site's base URL, so the app
 * works at the domain root as well as in a sub-folder (e.g. GitHub Pages /grow/).
 */
export const asset = (path: string) => import.meta.env.BASE_URL + path.replace(/^\//, '');
