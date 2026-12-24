// Motyw Eventora: ustawiony przed pierwszym malowaniem i zmieniany razem z przełącznikiem w menu Eventora.
const applyTheme = () => {
  let dark = false;
  try { dark = localStorage.getItem('akademia_theme') === 'dark'; } catch (e) { }
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
};
applyTheme();
addEventListener('storage', e => { if (e.key === 'akademia_theme') applyTheme(); });
