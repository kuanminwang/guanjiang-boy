import { lang, tr } from './i18n';
import { MAX_NAME, cleanName, isTooLong } from './systems/name';
import { FONT, VIEW } from './ui';

/** 用網頁原生輸入框取名，才能支援注音、拼音等輸入法 */
export function askForName(canvas: HTMLCanvasElement): Promise<string> {
  return new Promise((done) => {
    const form = document.createElement('form');
    form.className = 'name-form';
    form.style.fontFamily = FONT;
    form.innerHTML = '<label for="player-name"></label><input id="player-name" autocomplete="off" spellcheck="false" /><p aria-live="polite"></p><button></button>';
    form.querySelector('label')!.textContent = tr('你的名字');
    form.querySelector('button')!.textContent = tr('就叫這個名字');
    const input = form.querySelector('input')!, hint = form.querySelector('p')!;
    const normal = tr('最多 {0} 個字', ['en', 'de', 'vi'].includes(lang()) ? MAX_NAME * 2 : MAX_NAME);
    hint.textContent = normal;
    // 跟著遊戲畫面縮放
    const place = () => {
      const r = canvas.getBoundingClientRect();
      form.style.left = `${r.left + r.width / 2}px`;
      form.style.top = `${r.top + r.height / 2}px`;
      form.style.fontSize = `${(r.height / VIEW.height) * 32}px`;
    };
    // 打字時不要觸發遊戲按鍵
    form.addEventListener('keydown', (e) => e.stopPropagation());
    input.addEventListener('input', () => { hint.textContent = isTooLong(input.value) ? tr('太長了，只會留下「{0}」', cleanName(input.value)) : normal; });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = cleanName(input.value);
      if (!name) { hint.textContent = tr('先告訴師父你的名字吧。'); input.focus(); return; }
      window.removeEventListener('resize', place);
      form.remove();
      done(name);
    });
    window.addEventListener('resize', place);
    place();
    document.body.append(form);
    window.setTimeout(() => input.focus(), 150); // 避開剛才按下的確定鍵
  });
}
