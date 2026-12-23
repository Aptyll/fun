import css from './theme.css?inline'; // a <style> element, because hosted pages may refuse separate style sheets

const style = document.createElement('style');
style.textContent = css;
document.head.prepend(style);

// Fetched as data for the same reason. Until they arrive, or if they never do, Georgia stands in.
const FONTS = { Alegreya: 'alegreya', Fondamento: 'fondamento' };
for (const [name, file] of Object.entries(FONTS)) {
  void fetch(`${import.meta.env.BASE_URL}fonts/${file}.woff2`)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`HTTP ${r.status}`))))
    .then((data) => new FontFace(name, data).load())
    .then((font) => document.fonts.add(font))
    .catch((e) => console.warn(`Font ${name} could not load`, e));
}
