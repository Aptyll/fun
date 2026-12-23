import * as THREE from 'three';
import type { MapDef } from '../maps/map';
import type { FullMood } from '../sky/blend';

/** Sun, sky and what metal reflects, coloured by the map's mood. */
export class LightRig {
  readonly sun = new THREE.DirectionalLight();
  private sky = new THREE.HemisphereLight();
  private studio?: THREE.WebGLRenderTarget;

  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene) {
    const { sun } = this;
    sun.castShadow = true;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.05;
    scene.add(sun, sun.target, this.sky);
  }

  /** Sun and sky for this moment. */
  shine(mood: FullMood) {
    const { sun, sky, scene } = this;
    sun.color.copy(mood.sun); sun.intensity = mood.sunPower;
    sky.color.copy(mood.sky); sky.groundColor.copy(mood.bounce); sky.intensity = mood.skyPower;
    scene.environmentIntensity = mood.envPower;
    scene.background = mood.backdrop; // mist tone, so edges against the open drop blend without a dark outline
  }

  /** Bakes what metal reflects on a map. */
  reflect({ mood }: MapDef) {
    // soft gradient studio so metal has something to reflect
    const s = new THREE.Scene(), ball = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: { uLow: { value: mood.envLow }, uHigh: { value: mood.envHigh }, uSunCol: { value: mood.envSun }, uDir: { value: new THREE.Vector3(...mood.sunDir).normalize() } },
      vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 uLow, uHigh, uSunCol, uDir; void main(){ vec3 d=normalize(p); vec3 c=mix(uLow,uHigh,smoothstep(-.25,.35,d.y));
        c+=uSunCol*pow(max(0.,dot(d,uDir)),24.); c+=vec3(.7,.6,.9)*smoothstep(.55,.95,d.y); gl_FragColor=vec4(c,1.); }`,
    }));
    s.add(ball);
    const g = new THREE.PMREMGenerator(this.renderer), t = g.fromScene(s, 0.02);
    g.dispose(); ball.geometry.dispose(); ball.material.dispose();
    this.studio?.dispose();
    this.studio = t;
    this.scene.environment = t.texture;
  }
}
