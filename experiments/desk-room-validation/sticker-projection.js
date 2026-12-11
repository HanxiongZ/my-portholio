import stickers from './cv-focus/sticker-detail.json';
import wallPhotos from './cv-focus/wall-photo-detail.json';

const vec2 = values => `vec2(${values.map(value => value.toFixed(1)).join(',')})`;

const details = {Sticker:stickers, WallPhoto:wallPhotos};

export function addDetailProjection(fragment, textureNames, indices, label) {
  if (!indices.length) return fragment;
  const detail=details[label];
  const regions = detail.regions.map(({crop: [left, top, right, bottom], tile, focusTile}) => `{
    vec2 local = pixel - ${vec2([left, top])};
    vec2 inside = min(local, ${vec2([right-left, bottom-top])} - local);
    float edge = min(inside.x, inside.y);
    if (edge > 0.0) {
      vec2 texel = (local + ${vec2(tile)}) / ${vec2(detail.atlasSize)};
      vec4 detailPixel = texture2D(atlas, vec2(texel.x, 1.0 - texel.y));
      ${focusTile ? `vec2 focusedTexel = (local + ${vec2(focusTile)}) / ${vec2(detail.atlasSize)};
      detailPixel = mix(detailPixel, texture2D(atlas, vec2(focusedTexel.x, 1.0 - focusedTexel.y)), uWallPhotoFocus);` : ''}
      return mix(base, detailPixel, smoothstep(0.0, ${(detail.feather??24).toFixed(1)}, edge));
    }
  }`).join('\n');
  const samplers = indices.map(index => `uniform sampler2D u${label}${index};`).join('\n');
  const header = `${samplers}
  uniform float u${label}Ready[5];
  ${label==='WallPhoto'?'uniform float uWallPhotoFocus;':''}
  vec4 project${label}Detail(vec4 base, sampler2D atlas, vec2 uv, float ready) {
    if (ready < 0.5) return base;
    vec2 pixel = vec2(uv.x, 1.0 - uv.y) * ${vec2(detail.renderSize)};
    ${regions}
    return base;
  }
  `;
  for (const index of indices) {
    const sample = `texture2D(${textureNames[index]},uv)`;
    fragment = fragment.replace(sample,
      `project${label}Detail(${sample},u${label}${index},pinned,u${label}Ready[${index}])`);
  }
  return header + fragment;
}
