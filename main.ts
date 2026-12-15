import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const file = readdirSync(inDir)[0];
const rows = JSON.parse(readFileSync(inDir + '/' + file, 'utf8'));

// Quote a CSV field exactly when it holds a comma, quote, LF or CR.
function quote(s) {
  if (s.indexOf('"') >= 0) return '"' + s.replaceAll('"', '""') + '"';
  if (s.indexOf(',') >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0)
    return '"' + s + '"';
  return s;
}

const colIdx = Object.create(null); // dotted column name -> temporary index
const names = []; // temporary index -> dotted column name
const rowPairs = new Array(rows.length); // per row: [tempIdx, cellText, ...]
let pairs = null;
let totalCells = 0;

// Prefix-node cache. A node is [dottedPrefix, leafDict, childDict]: leafDict
// maps a raw key to its column index, childDict maps a raw key to the node
// for the nested object under it (a key may be a leaf in some rows and an
// object in others, so the two live apart). Repeated shapes then cost one
// short-key lookup instead of building the dotted name and hashing it, which
// matters most under deep nesting. First sight of a (prefix, key) registers
// the column by its full dotted name, so {"a.b":1} and {"a":{"b":2}} share
// one column, and __proto__ / constructor keys are plain dict entries.
function walk(obj, node) {
  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    const v = obj[key];
    const t = typeof v;
    if (t === 'object' && v !== null && !Array.isArray(v)) {
      let child = node[2][key];
      if (child === undefined) {
        child = [node[0] + key + '.', Object.create(null), Object.create(null)];
        node[2][key] = child;
      }
      walk(v, child);
    } else {
      let idx = node[1][key];
      if (idx === undefined) {
        const name = node[0] + key;
        idx = colIdx[name];
        if (idx === undefined) {
          idx = names.length;
          colIdx[name] = idx;
          names.push(name);
        }
        node[1][key] = idx;
      }
      // Final cell text, quoted once here: strings decoded, numbers in
      // JSON.stringify form (String(v) agrees for every finite number),
      // booleans as-is, null empty, arrays as compact JSON.
      pairs.push(idx,
        t === 'string' ? quote(v) :
        t === 'number' ? String(v) :
        t === 'boolean' ? (v ? 'true' : 'false') :
        v === null ? '' :
        quote(JSON.stringify(v)));
    }
  }
}

const root = ['', Object.create(null), Object.create(null)];
for (let r = 0; r < rows.length; r++) {
  pairs = [];
  walk(rows[r], root);
  rowPairs[r] = pairs;
  totalCells += pairs.length;
}

names.sort(); // default JS order: UTF-16 code units
const ncols = names.length;
const remap = new Array(ncols); // temporary index -> final column position
const headerCells = new Array(ncols);
for (let i = 0; i < ncols; i++) {
  remap[colIdx[names[i]]] = i;
  headerCells[i] = quote(names[i]);
}
const header = headerCells.join(',');

let out;
const avgCells = rows.length ? totalCells / (2 * rows.length) : 0;
if (ncols > avgCells * 32) {
  // Very sparse table: sort each row's few cells by final position
  // (insertion sort on the interleaved pairs) and emit comma runs for the
  // gaps. The threshold is high because this JS loop only beats the native
  // join below when a row touches a tiny fraction of the columns.
  out = header + '\n';
  for (let r = 0; r < rows.length; r++) {
    const p = rowPairs[r];
    for (let i = 0; i < p.length; i += 2) p[i] = remap[p[i]];
    for (let i = 2; i < p.length; i += 2) {
      const pos = p[i];
      const txt = p[i + 1];
      let j = i - 2;
      while (j >= 0 && p[j] > pos) {
        p[j + 2] = p[j];
        p[j + 3] = p[j + 1];
        j -= 2;
      }
      p[j + 2] = pos;
      p[j + 3] = txt;
    }
    if (p.length === 0) {
      out += (ncols > 0 ? ','.repeat(ncols - 1) : '') + '\n';
      continue;
    }
    let line = ','.repeat(p[0]) + p[1];
    for (let i = 2; i < p.length; i += 2)
      line += ','.repeat(p[i] - p[i - 2]) + p[i + 1];
    out += line + ','.repeat(ncols - 1 - p[p.length - 2]) + '\n';
  }
} else {
  // Place cells into a reused buffer and let join emit the commas;
  // untouched slots (missing fields) join as empty fields.
  const parts = new Array(rows.length + 1);
  parts[0] = header;
  const buf = new Array(ncols);
  for (let r = 0; r < rows.length; r++) {
    const p = rowPairs[r];
    for (let i = 0; i < p.length; i += 2) buf[remap[p[i]]] = p[i + 1];
    parts[r + 1] = buf.join(',');
    for (let i = 0; i < p.length; i += 2) buf[remap[p[i]]] = undefined;
  }
  out = parts.join('\n') + '\n';
}

const dot = file.lastIndexOf('.');
const outName = (dot > 0 ? file.slice(0, dot) : file) + '.out';
writeFileSync(outDir + '/' + outName, out);
