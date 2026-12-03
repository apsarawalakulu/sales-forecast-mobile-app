/**
 * Preview APKs are pointed at a Laravel server running on the local network
 * over plain HTTP, so Android must allow cleartext traffic for that profile.
 * Production builds keep the Android default (cleartext disabled).
 */
module.exports = ({ config }) => {
  if (process.env.EAS_BUILD_PROFILE !== 'preview') {
    return config;
  }

  const plugins = (config.plugins ?? []).map((plugin) =>
    plugin === 'expo-build-properties'
      ? ['expo-build-properties', { android: { usesCleartextTraffic: true } }]
      : plugin,
  );

  return { ...config, plugins };
};
