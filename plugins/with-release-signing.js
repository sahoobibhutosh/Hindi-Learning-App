const { withAppBuildGradle, withSettingsGradle } = require('expo/config-plugins');

const signing = `signingConfigs {
        hindiflowRelease {
            def keyPath = System.getenv('HINDIFLOW_KEYSTORE')
            if (keyPath) {
                storeFile file(keyPath)
                storePassword System.getenv('HINDIFLOW_STORE_PASSWORD')
                keyAlias System.getenv('HINDIFLOW_KEY_ALIAS') ?: 'hindiflow'
                keyPassword System.getenv('HINDIFLOW_KEY_PASSWORD') ?: storePassword
            }
        }`;

module.exports = function withReleaseSigning(config) {
  config = withAppBuildGradle(config, config => {
    const contents = config.modResults.contents;
    if (contents.includes('hindiflowRelease')) return config;
    const next = contents.replace('signingConfigs {', signing)
      .replace(/(release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/, '$1signingConfig signingConfigs.hindiflowRelease');
    if (!next.includes('signingConfig signingConfigs.hindiflowRelease')) {
      throw new Error('Expo Android template changed. Could not apply HindiFlow release signing.');
    }
    config.modResults.contents = next;
    return config;
  });
  return withSettingsGradle(config, config => {
    if (!config.modResults.contents.includes('HINDIFLOW_BUILD_REACT_NATIVE_FROM_SOURCE')) {
      config.modResults.contents += `
if (System.getenv('HINDIFLOW_BUILD_REACT_NATIVE_FROM_SOURCE') == '1') {
  includeBuild('../node_modules/react-native') {
    dependencySubstitution {
      substitute(module('com.facebook.react:react-android')).using(project(':packages:react-native:ReactAndroid'))
      substitute(module('com.facebook.hermes:hermes-android')).using(project(':packages:react-native:ReactAndroid:hermes-engine'))
    }
  }
}
`;
    }
    return config;
  });
};
