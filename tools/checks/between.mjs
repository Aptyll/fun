// What covers a change of place: src/ui/between.ts and vista.ts. Each check runs in the page by itself.
export default {
  'every map can be seen from afar while the hero is on the way': () => {
    const missing = Object.keys(places.MAPS).filter((id) => !fun.between.VISTAS[id]);
    return missing.length ? `No picture for ${missing.join(', ')}. See VISTAS in src/ui/vista.ts` : '';
  },
  'the light of a portal leaves nothing on the page': async () => {
    const { flood, thin, view, PORTAL } = fun.between, host = document.body.appendChild(document.createElement('div')), at = { x: 100, y: 100 };
    (await flood(host, PORTAL, at, 120)).remove();
    await thin(host, PORTAL, at, 120);
    const left = host.childElementCount, still = view('bellfrost').querySelector('canvas').width;
    host.remove();
    return left ? `${left} things stayed behind` : still ? '' : 'The land was not painted';
  },
};
