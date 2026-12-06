// Gives the unit tests a fake IndexedDB so Dexie works without a browser.
import 'fake-indexeddb/auto'

// Unit tests never call the real AI, whatever key the shell has.
delete process.env.ANTHROPIC_API_KEY
