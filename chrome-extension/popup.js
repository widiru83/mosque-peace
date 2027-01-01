const BASE_URL = 'https://mosque.widirustudio.com/';

document.getElementById('open-app')?.addEventListener('click', () => {
  chrome.tabs.create({ url: BASE_URL });
  window.close();
});

document.getElementById('open-reports')?.addEventListener('click', () => {
  chrome.tabs.create({ url: `${BASE_URL}#/laporan` });
  window.close();
});
