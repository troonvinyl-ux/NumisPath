import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./browser',testMatch:'coin-photo.spec.mjs',timeout:90000,workers:1,
 outputDir:'coin-photo-browser-results',reporter:[['list'],['json',{outputFile:'coin-photo-browser-report.json'}]],
 use:{baseURL:'http://127.0.0.1:4177',trace:'retain-on-failure',screenshot:'only-on-failure'},
 projects:[{name:'chromium',use:{...devices['Desktop Chrome']}},{name:'webkit',use:{...devices['iPhone 13']}}],
 webServer:{command:'npx vite --host 127.0.0.1 --port 4177',url:'http://127.0.0.1:4177/scripts/browser/fixtures/coin-photo.html',reuseExistingServer:!process.env.CI},
});
