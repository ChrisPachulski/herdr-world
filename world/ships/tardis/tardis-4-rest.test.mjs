// One share of the TARDIS's own tests (tardis.parts.mjs): every test the other four files do not run.
globalThis.TARDIS_PART = 'rest';
await import('./tardis.parts.mjs');
