import type { CapacitorConfig } from '@capacitor/cli';

// `npm run ios:live` sets CAP_SERVER_URL so the installed app loads the Mac's
// `npm run dev:ios` server and live-reloads. Every other sync (ios:install,
// release builds) leaves it unset, so the app ships its bundled copy.
const liveServerUrl = process.env.CAP_SERVER_URL;

const config: CapacitorConfig = {
  appId: 'com.macromaxxer.app',
  appName: 'Macro Maxxer',
  webDir: 'out',
  ...(liveServerUrl ? { server: { url: liveServerUrl, cleartext: true } } : {}),
};

export default config;
