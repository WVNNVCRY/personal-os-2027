export function applyTheme(document, preference) {
  const theme = preference === 'light' ? 'light' : 'dark';
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.body).backgroundColor;
  return theme;
}
