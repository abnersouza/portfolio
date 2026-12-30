// Only the previous React index requests this URL. Switch it to the current
// site after Workbox retires, unless a visitor has started filling out the form.
if (document.getElementById('root') && 'serviceWorker' in navigator) {
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data !== 'portfolio:retired' ||
        event.source?.scriptURL !== location.origin + '/service-worker.js') return;
    if (Array.from(document.querySelectorAll('textarea,input')).some(field => field.value)) return;
    location.reload();
  });
}
