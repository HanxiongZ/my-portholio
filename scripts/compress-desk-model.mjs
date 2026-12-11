// Losslessly re-encode the room model with EXT_meshopt_compression (the desk engine sets
// MeshoptDecoder on its GLTF loader, and still loads uncompressed models too).
// Vertex buffers round-trip byte for byte; index buffers keep every triangle and its winding.
// node scripts/compress-desk-model.mjs [in.glb] [out.glb]   (default: the published room model, in place)
import fs from "node:fs";
import { MeshoptEncoder, MeshoptDecoder } from "meshoptimizer";

const input = process.argv[2] ?? "public/current-desk/assets/desk-room.glb";
const output = process.argv[3] ?? input;
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
const buf = fs.readFileSync(input);
const jsonLen = buf.readUInt32LE(12);
const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
const binStart = 20 + jsonLen + 8;
const binLen = buf.readUInt32LE(20 + jsonLen);
const bin = buf.subarray(binStart, binStart + binLen);
if (json.extensionsUsed?.includes("EXT_meshopt_compression")) {
  console.log(`${input} is already compressed.`);
  process.exit(0);
}
if (json.buffers.length !== 1) throw new Error("expected one buffer");

// Which bufferViews are index buffers vs. vertex attributes
const role = new Map();
for (const mesh of json.meshes) for (const p of mesh.primitives) {
  for (const a of Object.values(p.attributes)) role.set(json.accessors[a].bufferView, { kind: "attr", acc: json.accessors[a] });
  if (p.indices !== undefined) role.set(json.accessors[p.indices].bufferView, { kind: "index", acc: json.accessors[p.indices] });
  if ((p.mode ?? 4) !== 4) throw new Error("only triangle lists supported");
}
const size = { 5126: 4, 5125: 4, 5123: 2, 5121: 1 };
const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const chunks = [];
let offset = 0;
json.bufferViews.forEach((view, i) => {
  const r = role.get(i);
  const raw = new Uint8Array(bin.buffer, bin.byteOffset + (view.byteOffset || 0), view.byteLength);
  if (!r || (r.acc.byteOffset || 0) !== 0) throw new Error("unsupported view " + i);
  const stride = r.kind === "index" ? size[r.acc.componentType] : view.byteStride || size[r.acc.componentType] * comps[r.acc.type];
  const count = view.byteLength / stride;
  const mode = r.kind === "index" ? "TRIANGLES" : "ATTRIBUTES";
  const enc = MeshoptEncoder.encodeGltfBuffer(raw, count, stride, mode, 0);
  // verify round trip
  const dec = new Uint8Array(count * stride);
  MeshoptDecoder.decodeGltfBuffer(dec, count, stride, enc, mode);
  if (r.kind === "attr" && Buffer.compare(Buffer.from(dec), Buffer.from(raw)) !== 0) throw new Error("vertex round trip mismatch " + i);
  if (r.kind === "index") {
    const A = stride === 2 ? new Uint16Array(raw.slice().buffer) : new Uint32Array(raw.slice().buffer);
    const B = stride === 2 ? new Uint16Array(dec.buffer) : new Uint32Array(dec.buffer);
    for (let t = 0; t < A.length; t += 3) {
      const a = [A[t], A[t + 1], A[t + 2]], b = [B[t], B[t + 1], B[t + 2]];
      const same = [0, 1, 2].some((k) => a[0] === b[k] && a[1] === b[(k + 1) % 3] && a[2] === b[(k + 2) % 3]);
      if (!same) throw new Error(`index mismatch view ${i} tri ${t / 3}`);
    }
  }
  const pad = (4 - (enc.length % 4)) % 4;
  chunks.push(Buffer.from(enc), Buffer.alloc(pad));
  view.extensions = { EXT_meshopt_compression: { buffer: 0, byteOffset: offset, byteLength: enc.length, byteStride: stride, mode, count } };
  view.buffer = 1;
  if (r.kind === "attr") view.byteStride = stride;
  console.log(`view ${i} ${mode} ${view.byteLength} -> ${enc.length}`);
  offset += enc.length + pad;
});
json.buffers = [{ byteLength: offset }, { byteLength: binLen, extensions: { EXT_meshopt_compression: { fallback: true } } }];
json.extensionsUsed = [...new Set([...(json.extensionsUsed || []), "EXT_meshopt_compression"])];
json.extensionsRequired = [...new Set([...(json.extensionsRequired || []), "EXT_meshopt_compression"])];
let jsonBuf = Buffer.from(JSON.stringify(json));
jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc((4 - (jsonBuf.length % 4)) % 4, 0x20)]);
const binBuf = Buffer.concat(chunks);
const header = Buffer.alloc(12);
header.write("glTF", 0); header.writeUInt32LE(2, 4); header.writeUInt32LE(12 + 8 + jsonBuf.length + 8 + binBuf.length, 8);
const jh = Buffer.alloc(8); jh.writeUInt32LE(jsonBuf.length, 0); jh.write("JSON", 4);
const bh = Buffer.alloc(8); bh.writeUInt32LE(binBuf.length, 0); bh.write("BIN\0", 4);
fs.writeFileSync(output, Buffer.concat([header, jh, jsonBuf, bh, binBuf]));
console.log(`${input}: ${buf.length} -> ${output}: ${12 + 8 + jsonBuf.length + 8 + binBuf.length}`);
