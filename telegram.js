// Внешняя страница показывает вход в Telegram. Скрипт нужен только Mini App.
let tg;
let backVisible=false;
let hideAction;
const supports = version => tg?.isVersionAtLeast?.(version);
export function backButton(visible) {
  backVisible=visible;
  if(supports('6.1')) visible ? tg.BackButton.show() : tg.BackButton.hide();
}
export function haptic() {
  if(supports('6.1')) tg.HapticFeedback?.impactOccurred('light');
  else navigator.vibrate?.(16);
}
export const canExpand = () => supports('8.0');
export const canPay = () => !!supports('6.1') && typeof tg.openInvoice==='function';
export function showInvoice(url,done) {
  if(!canPay())throw Error('Обнови Telegram, чтобы открыть счёт.');
  tg.openInvoice(url,done);
}
export const gameLink = 'https://t.me/userogramapp?startapp';
export function share(text,code='') {
  const url=gameLink+(/^[a-f0-9]{20}$/.test(code)?`=ref_${code}`:'');
  if(supports('6.1')&&tg.openTelegramLink){
    tg.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`);
    return;
  }
  if(navigator.share)return navigator.share({text,url}).catch(error=>{
    if(error.name!=='AbortError')return {url,text};
  });
  return {url,text};
}
export function fullscreen() {
  if (canExpand()) tg.isFullscreen?tg.exitFullscreen():tg.requestFullscreen();
}
export function setupTelegram(back,hide,resume,ready) {
  hideAction=hide;
  const init=()=>{
    tg=window.Telegram?.WebApp;
    if (!tg) return;
    const resize=()=>{
      const s=document.documentElement.style;
      if (tg.viewportStableHeight>0) s.setProperty('--app-height',`${tg.viewportStableHeight}px`);
      for(const side of ['top','right','bottom','left']) {
        const px=(tg.safeAreaInset?.[side]||0)+(tg.contentSafeAreaInset?.[side]||0);
        s.setProperty(`--tg-${side}`,`${px}px`);
      }
    };
    tg.ready();
    tg.expand();
    if(supports('6.1')) {
      tg.BackButton.onClick(back);
      backButton(backVisible);
      if(supports('6.9')) tg.setHeaderColor('#101114');
      tg.setBackgroundColor('#101114');
    }
    if(supports('8.0')) {
      tg.setBottomBarColor?.('#101114');
      for (const type of ['safeAreaChanged','contentSafeAreaChanged','fullscreenChanged']) tg.onEvent(type,resize);
      let inactive=false;
      tg.onEvent('deactivated',()=>{inactive=true;hideAction?.();});
      tg.onEvent('activated',()=>{
        if(!inactive)return;
        inactive=false;
        resize();
        resume?.();
      });
    }
    tg.onEvent('viewportChanged',e=>{if(e?.isStateStable!==false)resize()});
    resize();
  };
  if(window.Telegram?.WebApp) init();
  else if(/tgWebApp(Version|Data|Platform)=/.test(location.hash) || window.TelegramWebviewProxy) {
    const s=document.createElement('script');
    s.async=true;
    s.src='https://telegram.org/js/telegram-web-app.js';
    s.onload=()=>{init();ready?.();};
    document.head.append(s);
  }
}
