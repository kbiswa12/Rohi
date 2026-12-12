/* ROHI website flag; and ROHI is never shown inside another website (it hides itself there). */
window.ROHI_SITE = true;
if (window.top !== window.self) {
  document.documentElement.style.display = 'none';
  try { window.top.location.replace(window.location.href); } catch (e) {}
}
