// Textures are compressed on the graphics card during play. Machines without one skip that, so here it is asked for by hand, on a small picture with hard cases.
export default {
  'compressed textures look like the originals': async () => {
    const { THREE, renderer: r, Press } = fun, N = 128, bad = [], press = new Press(r), pic = new ImageData(N, N);
    for (let i = 0; i < N * N; i++) { // soft slopes, a hard border between two colours, and fine grain
      const x = i % N, y = (i / N) | 0, grain = ((x * 7919 + y * 104729) % 13) - 6, side = x + y * 0.4 > 90;
      pic.data.set(side ? [200 + grain, 60 + y / 4, 30] : [40 + x, 90 + y / 2 + grain, 150 - x / 2], i * 4);
      pic.data[i * 4 + 3] = 255;
    }
    const image = await createImageBitmap(pic, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), target = new THREE.WebGLRenderTarget(N, N, { depthBuffer: false });
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), scene = new THREE.Scene().add(quad), got = new Uint8Array(N * N * 4);
    quad.frustumCulled = false;
    for (const [use, channels, limit] of [['colour', [0, 1, 2], 4], ['bumps', [0, 1], 5], ['shine', [1, 2], 5], ['relief', [0, 1], 5]]) {
      const s = await press.squeeze(image, use, () => true), t = new THREE.CompressedTexture(s.mipmaps, N, N, s.format);
      t.needsUpdate = true;
      quad.material = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: { t: { value: t } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; out vec4 c; void main(){ c = vec4(texelFetch(t, ivec2(gl_FragCoord.xy), 0).rgb, 1.0); }' });
      const was = r.getRenderTarget();
      r.setRenderTarget(target); r.render(scene, new THREE.Camera()); r.readRenderTargetPixels(target, 0, 0, N, N, got); r.setRenderTarget(was);
      let sum = 0;
      for (let i = 0; i < N * N; i++) for (const c of channels) sum += (got[i * 4 + c] - pic.data[i * 4 + c]) ** 2;
      const off = Math.sqrt(sum / (N * N * channels.length));
      if (off > limit) bad.push(`${use} is off by ${off.toFixed(1)} of 255 on average, over ${limit}`);
      if (s.mipmaps.length !== 8) bad.push(`${use} has ${s.mipmaps.length} sizes instead of 8`);
      quad.material.dispose(); t.dispose();
    }
    press.rest(); target.dispose(); quad.geometry.dispose();
    return bad.join('; ');
  },
};
