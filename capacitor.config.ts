import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.dharmayudha.mobile',
  appName: 'Dharmayudha',
  webDir: 'dist',
  backgroundColor: '#100f0c',
  ios: { contentInset: 'never', backgroundColor: '#100f0c' },
  android: { backgroundColor: '#100f0c' },
}

export default config
