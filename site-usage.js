import { watch } from './vendor/vue.esm-browser.prod.js';

const MEASUREMENT_ID = 'G-BTNKDZF30F';
const SITE = 'https://mr-gilberto.github.io/runningpistabenitojuarez/';
const titles = { km: 'Por kilómetro', paces: 'Ritmos', pace: 'Pace' };

export function useAnalytics(browser, currentView, id = MEASUREMENT_ID) {
  const { location, document } = browser;
  const page = location.origin + location.pathname;
  if (!/^G-[A-Z0-9]+$/.test(id) || (page !== SITE && page !== SITE + 'index.html')) return () => {};

  browser.dataLayer ??= [];
  function gtag() { browser.dataLayer.push(arguments); }
  browser.gtag = gtag;
  gtag('js', new Date());
  gtag('config', id, {
    send_page_view: false,
    // Shared links include a workout snapshot. Only report the public site URL.
    page_location: SITE,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });

  let blocked = false;
  try {
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
    script.onerror = () => { blocked = true; };
    document.head.append(script);
  } catch { return () => {}; }

  const title = () => titles[currentView()] ?? 'Entrenamiento';
  function track(name) {
    if (blocked) return;
    const params = { page_title: title() + ' · Pista BJ' };
    if (name === 'share') params.method = 'clipboard';
    gtag('event', name, params);
  }
  watch(title, () => track('page_view'), { immediate: true });
  return track;
}
