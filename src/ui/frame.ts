import css from './frame.css?inline'; // as text, because a strict host allows no style files

const art = (name: string) => `url("${new URL(`${import.meta.env.BASE_URL}hud/${name}.webp`, document.baseURI).href}")`;
const style = document.createElement('style');
style.textContent = `:root { --frame: ${art('window')}; --ring: ${art('portrait')}; --grain: ${art('grain')}; }\n${css}`;
document.head.append(style);
