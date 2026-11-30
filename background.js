// Cuando una pestaña falla por falta de conexión, la llevamos al juego
// (en lugar del dinosaurio de Chrome). Guardamos la URL original para reintentar.
const GAME = chrome.runtime.getURL('game.html');

// Siempre indica "sin conexión".
const OFFLINE_ERRORS = ['net::ERR_INTERNET_DISCONNECTED', 'net::ERR_NETWORK_CHANGED'];
// Solo cuenta si el navegador además sabe que está offline (evita secuestrar dominios mal escritos).
const MAYBE_OFFLINE_ERRORS = [
  'net::ERR_NAME_NOT_RESOLVED',
  'net::ERR_CONNECTION_FAILED',
  'net::ERR_CONNECTION_TIMED_OUT',
  'net::ERR_ADDRESS_UNREACHABLE',
];

chrome.webNavigation.onErrorOccurred.addListener((details) => {
  if (details.frameId !== 0 || details.url.startsWith(GAME)) return;
  const offline =
    OFFLINE_ERRORS.includes(details.error) ||
    (MAYBE_OFFLINE_ERRORS.includes(details.error) && !navigator.onLine);
  if (!offline) return;
  chrome.tabs
    .update(details.tabId, { url: `${GAME}?from=${encodeURIComponent(details.url)}` })
    .catch(() => {});
});

chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: GAME });
});
