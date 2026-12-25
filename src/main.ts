import { initLang } from './i18n';

// 先決定語言，再載入遊戲：許多文字在載入時就會讀取
await initLang();
await import('./game');
