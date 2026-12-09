const { withAndroidManifest } = require('expo/config-plugins');

module.exports = config => withAndroidManifest(config, config => {
  const manifest = config.modResults.manifest;
  const queries = manifest.queries ??= [];
  const first = queries[0] ?? (queries[0] = {});
  const intents = first.intent ??= [];
  for (const name of ['android.intent.action.TTS_SERVICE', 'android.speech.RecognitionService']) {
    if (!queries.some(query => query.intent?.some(intent => intent.action?.some(action => action.$['android:name'] === name)))) {
      intents.push({ action: [{ $: { 'android:name': name } }] });
    }
  }
  return config;
});
