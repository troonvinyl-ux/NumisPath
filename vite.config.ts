import { defineConfig, loadConfigFromFile, mergeConfig } from 'vite';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

// OnSpace may invoke Vite directly rather than npm run dev/build.
// Both must serve the exact same SWISH Web V2 coin profile, never src/App.tsx.
export default defineConfig(async env => {
  const root = __dirname;
  if (env.isPreview) {
    return {root,build:{outDir:path.join(root,'dist')},preview:{host:'0.0.0.0',port:8080}};
  }
  const prepared=spawnSync(process.execPath,[path.join(root,'scripts/build-numispath.mjs'),'--prepare-preview'],{cwd:root,stdio:'inherit'});
  if(prepared.error||prepared.status!==0)throw new Error('NumisPath could not prepare the authoritative SWISH frontend. No legacy authentication fallback is allowed.');
  const shared=path.join(root,'.numispath-source');
  const configPath=path.join(shared,'vite.config.ts');
  if(!existsSync(configPath))throw new Error('Shared SWISH frontend configuration is missing.');
  const upstream=await loadConfigFromFile(env,configPath,shared);
  if(!upstream)throw new Error('Shared SWISH Vite configuration could not be loaded.');
  return mergeConfig(upstream.config,{
    root:shared,
    envDir:shared,
    server:{host:'0.0.0.0',port:8080,fs:{allow:[shared,path.join(root,'node_modules')]}},
    build:{outDir:path.join(root,'dist'),emptyOutDir:true},
    resolve:{alias:{'@':path.join(shared,'src')}},
  });
});
