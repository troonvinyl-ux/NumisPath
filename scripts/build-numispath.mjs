import { resolve } from 'node:path';
import { build, createServer } from 'vite';

// Build the same workspace that is shown in OnSpace, not a second source checkout.
// The previous pinned-source builder is preserved in build-legacy-numispath.mjs.
const args = process.argv.slice(2);
if (args.some(arg => !['--dev', '--prepare-preview', '--prepare-only'].includes(arg))) {
 throw new Error('Unsupported build option. NumisPath releases now build the current workspace with Vite.');
}
const config = { root: process.cwd(), configFile: resolve(process.cwd(), 'vite.config.ts') };
if (args.includes('--dev')) {
 const server = await createServer(config);
 await server.listen();
 server.printUrls();
} else if (args.includes('--prepare-preview') || args.includes('--prepare-only')) {
 // Compatibility with the platform preparation hook: no generated frontend is needed.
 console.log('NumisPath preview uses the current workspace; no separate source checkout was created.');
} else {
 await build(config);
 console.log('NumisPath workspace build completed. Run node scripts/verify-launch.mjs before publishing.');
}
