// Common UI utilities
window.showMessage = function (elementId) {
  const el = document.getElementById(elementId);
  if (!el) return;
  el.style.display = 'block';
  setTimeout(() => {
    el.style.display = 'none';
  }, 3000);
};
