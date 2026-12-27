import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';
import path from 'node:path';
import { numispathAssets } from './scripts/vite/numispathAssets';

export default defineConfig({
 server: { host: '::', port: 8080 },
 plugins: [react(), numispathAssets()],
 resolve: { alias: { '@': path.resolve(__dirname, './src'), '@swish': path.resolve(__dirname, './src/swish') } },
 build:{rollupOptions:{input:{main:path.resolve(__dirname,'index.html'),seller:path.resolve(__dirname,'seller.html')}}},
});
