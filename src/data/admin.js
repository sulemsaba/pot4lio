// Everything the admin page edits: the site's collections, plus the letter templates, which
// only the admin page uses (they never load on the public site).
import { bundled, fileOf } from './index.js'
import letters from './letters.json'

export const allBundled = { ...bundled, letters }
export const ALL_KEYS = Object.keys(allBundled)
export { fileOf }
