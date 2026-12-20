import { watch } from './vendor/vue.esm-browser.prod.js';

const TAG_ID = 'GTM-MV5QHGDF'; // Google tag for the Pista BJ web stream (G-BTNKDZF30F).
const SITE = 'https://mr-gilberto.github.io/runningpistabenitojuarez/';
const titles = { km: 'Por kilómetro', tables: 'Tablas', paces: 'Ritmos', pace: 'Pace', times: 'Tiempos' };

export function useAnalytics(browser, currentView, id = TAG_ID) {
  const { location, document } = browser;
  const page = location.origin + location.pathname;
  if (!/^GTM-[A-Z0-9]+$/.test(id) || (page !== SITE && page !== SITE + 'index.html')) return () => {};

  browser.dataLayer ??= [];
  function gtag() { browser.dataLayer.push(arguments); }
  browser.gtag = gtag;
  const title = () => (titles[currentView()] ?? 'Entrenamiento') + ' · Pista BJ';
  // The Google tag sends the first page_view on startup.
  gtag('set', {
    page_title: title(),
    // Shared links include a workout snapshot. Only report the public site URL.
    page_location: SITE,
    allow_google_signals: false,
    allow_ad_personalization_signals: false,
  });
  gtag('js', new Date());

  let blocked = false;
  try {
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + id;
    script.onerror = () => { blocked = true; };
    document.head.append(script);
  } catch { return () => {}; }

  function track(name) {
    if (blocked) return;
    const params = { page_title: title() };
    if (name === 'share') params.method = 'clipboard';
    gtag('event', name, params);
  }
  watch(title, () => track('page_view'));
  return track;
}
