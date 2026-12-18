const fs = require('fs');
const path = require('path');

module.exports = function(api) {
  const envPath = path.resolve(__dirname, '.env');

  // Invalidate Babel cache whenever .env is modified so env changes take effect immediately
  if (typeof api.cache?.invalidate === 'function') {
    api.cache.invalidate(() => {
      try {
        return fs.statSync(envPath).mtimeMs;
      } catch (e) {
        return 0;
      }
    });
  } else {
    api.cache(false);
  }

  // Synchronize active EXPO_PUBLIC_* variables from .env into process.env
  try {
    if (fs.existsSync(envPath)) {
      const content = fs.readFileSync(envPath, 'utf8');
      const lines = content.split(/\r?\n/);
      const activeKeys = new Set();
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith('#')) continue;
        const match = trimmed.match(/^([A-Za-z0-9_]+)=(.*)$/);
        if (match) {
          const key = match[1].trim();
          let val = match[2].trim().replace(/^['"](.*)['"]$/, '$1');
          process.env[key] = val;
          activeKeys.add(key);
        }
      }
      for (const k of Object.keys(process.env)) {
        if (k.startsWith('EXPO_PUBLIC_') && !activeKeys.has(k)) {
          delete process.env[k];
        }
      }
    }
  } catch (e) {}

  return {
    presets: ['babel-preset-expo'],
    plugins: [
      'react-native-reanimated/plugin'
    ],
  };
};
