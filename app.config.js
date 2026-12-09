module.exports = {
  expo: {
    name: 'HindiFlow',
    slug: 'hindiflow',
    version: '1.0.0',
    icon: './assets/illustrations/icon.png',
    orientation: 'default',
    userInterfaceStyle: 'automatic',
    jsEngine: 'hermes',
    android: {
      package: 'com.hindiflow.learn',
      versionCode: 1,
      allowBackup: false,
      adaptiveIcon: {
        foregroundImage: './assets/illustrations/adaptive-icon.png',
        backgroundColor: '#164F3C',
      },
      permissions: ['android.permission.RECORD_AUDIO'],
      blockedPermissions: ['android.permission.INTERNET']
    },
    plugins: ['./plugins/with-offline-android', './plugins/with-release-signing', 'expo-sqlite', 'expo-audio', 'expo-notifications']
  }
};
