import type { Locale } from '@abaya/shared';
import type messages from '../messages/en.json';

// Makes t('Home.headline') type-checked against en.json, and locale typed as 'ar' | 'en'.
declare module 'next-intl' {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
