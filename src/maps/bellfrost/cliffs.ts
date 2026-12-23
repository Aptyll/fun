import type { PatchOptions } from '../../render/material';

/**
 * Bellfrost's own rock (tools/blender/peaks.py). Snow and ice are modelled, so the shader only has to tell the three apart by their paint
 * and give each its surface: slate that keeps a little rose where the light falls, thick snow, and clear blue ice.
 */
export const CLIFF_LOOK: PatchOptions = {
  rim: 0.35, surface: 'if (iceK > 0.0) { roughnessFactor = mix(roughnessFactor, 0.18, iceK); totalEmissiveRadiance += vec3(0.010,0.085,0.120)*iceK; }',
  fragHead: 'float iceK = 0.0;',
  color: /* glsl */ `{
    vec3 paint = diffuseColor.rgb;
    float cold = paint.b/max(paint.r, 0.01);
    snowK = smoothstep(0.30, 0.42, paint.r)*smoothstep(0.92, 1.0, cold);
    iceK = smoothstep(1.35, 1.9, cold)*smoothstep(0.12, 0.22, paint.g)*(1.0 - snowK);
    vec2 q = vec2(vWPos.x + vWPos.z*0.8, vWPos.y*0.45 + (vWPos.z - vWPos.x)*0.5);
    float d1 = texture2D(uNoise, q*0.06).r, d2 = texture2D(uNoise, vec2(q.x*0.9, q.y*0.16)).g, d3 = texture2D(uNoise, q*0.8).r;
    vec3 rock = mix(vec3(dot(paint, vec3(0.3,0.5,0.2))), paint, 0.72)*mix(vec3(0.70,0.84,1.16), vec3(1.10,0.98,0.96), smoothstep(0.35, 0.65, d1));
    rock *= 0.80 + 0.60*d2 + 0.60*d3;
    // powder caught by every small ledge
    float up = (vec4(normalize(vNormal), 0.0)*viewMatrix).y;
    float dust = smoothstep(0.62, 0.92, up + (d3 - 0.5)*0.9 + (d2 - 0.5)*0.5)*0.75;
    rock = mix(rock, uSnowTint*0.85, dust);
    diffuseColor.rgb = mix(mix(rock, paint*vec3(0.8,0.95,1.0), iceK), uSnowTint*(0.35 + 0.72*paint.g), snowK);
    snowK = max(snowK, dust*0.6);
  }`,
};

/** Lying snow with thickness: the pillows in caps.glb. */
export const SNOW_LOOK: PatchOptions = {
  rim: 0.25, surface: 'roughnessFactor = 0.78;',
  color: 'snowK = 1.0; diffuseColor.rgb = uSnowTint*(0.94 + 0.16*texture2D(uNoise, vWPos.xz*0.6).g);',
};
