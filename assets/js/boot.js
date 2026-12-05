/* Runs before the page paints so saved settings do not flash. Keep it tiny. */
(function () {
  var root = document.documentElement;
  var collapsed = false;
  try {
    var s = JSON.parse(localStorage.getItem('sg:settings') || '{}');
    if (s && s.reduceMotion) root.classList.add('reduce-motion');
    collapsed = JSON.parse(localStorage.getItem('sg:sidebar') || 'false') === true;
  } catch (e) { /* storage unavailable */ }
  var narrow = window.matchMedia && window.matchMedia('(max-width: 899px)').matches;
  var mode = (narrow || root.getAttribute('data-page') === 'game') ? 'drawer' : (collapsed ? 'rail' : 'full');
  root.setAttribute('data-sb', mode);
})();
