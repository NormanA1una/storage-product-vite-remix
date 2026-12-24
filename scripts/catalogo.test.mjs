import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { producto } from "../app/utils/producto-plataforma.ts";

const fila = (presentacion = {}, mas = {}) => ({
  id: "1", name: "Ron", category_id: "c", image_paths: ["t/products/1/k-800.webp"], alt_text: null, is_featured: false,
  presentaciones: [{ label: "Única", price: 480.5, sale_price: null, stock: null, ...presentacion }], ...mas,
});

test("precio, oferta y existencia de la plataforma, como los muestra la página", () => {
  const ve = (f) => { const { price, price_discount, tag } = producto(f, "https://x"); return [price, price_discount, tag]; };
  assert.deepEqual(ve(fila()), [480.5, 0, "Disponible"]);
  assert.deepEqual(ve(fila({ price: "480.50", sale_price: "450.25", stock: 5 })), [480.5, 450.25, "Disponible"]);
  assert.deepEqual(ve(fila({ stock: 0 })), [480.5, 0, "Agotado"]);
});

test("foto, destacado y presentación", () => {
  const p = producto(fila({}, { is_featured: true }), "https://x");
  assert.equal(p.image, "https://x/storage/v1/object/public/catalog/t/products/1/k-800.webp");
  assert.deepEqual([p.name, p.start_product, p.image_description], ["Ron", true, ""]);
  assert.equal(producto(fila({}, { image_paths: [] }), "https://x").image, "");
  assert.equal(producto(fila({ label: "Caja 24" }), "https://x").name, "Ron - Caja 24");
});

/** Una página falsa con 30 productos. */
async function pagina(t, cambiar = (l) => l, falla = () => false) {
  const servidor = createServer((pedido, r) => {
    const url = new URL(pedido.url, "http://x");
    if (url.pathname === "/foto") return r.writeHead(200, { "content-type": "image/png" }).end("x");
    if (falla(url)) return r.writeHead(500).end();
    let lista = Array.from({ length: 30 }, (_, i) => ({ name: `Ron ${String(i).padStart(2, "0")}`, price: 10 + i, price_discount: 0, tag: "Disponible", image: `${base}/foto` }));
    lista = cambiar(lista, base);
    const q = url.searchParams.get("q")?.trim().toLowerCase();
    const categoria = url.searchParams.get("category");
    lista = lista.filter((p) => (!q || p.name.toLowerCase().includes(q)) && (!categoria || categoria === "ron"));
    const desde = ((parseInt(url.searchParams.get("page")) || 1) - 1) * 19;
    r.end(JSON.stringify({ dataLoader: { error: null, count: lista.length, data: lista.slice(desde, desde + 20) }, categories: [{ slug: "ron", name: "Ron" }] }));
  });
  await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
  t.after(() => { servidor.closeAllConnections(); servidor.close(); });
  const base = `http://127.0.0.1:${servidor.address().port}`;
  return base;
}
const comparar = (...bases) =>
  new Promise((listo) => execFile(process.execPath, [fileURLToPath(new URL("comparar-catalogos.mjs", import.meta.url)), ...bases], (error, salida, fallas) => listo({ codigo: error?.code ?? 0, salida: salida + fallas })));

test("el comparador dice que son iguales solo si lo son", async (t) => {
  const buena = await pagina(t);
  const igual = await comparar(buena, await pagina(t));
  assert.equal(igual.codigo, 0, igual.salida);
  assert.match(igual.salida, /30 productos, 1 categorías/);

  const vecinos = await comparar(buena, await pagina(t, ([x, y, ...l]) => [y, x, ...l]));
  assert.equal(vecinos.codigo, 0, vecinos.salida);
  assert.match(vecinos.salida, /Cambian de lugar entre vecinos: Ron 00, Ron 01/);

  for (const [que, cambiar] of [
    ["precio", ([x, ...l]) => [{ ...x, price: 11 }, ...l]],
    ["oferta", ([x, ...l]) => [{ ...x, price_discount: 5 }, ...l]],
    ["falta uno", (l) => l.slice(1)],
    ["al revés", (l) => [...l].reverse()],
    ["sin foto", ([x, ...l]) => [{ ...x, image: "" }, ...l]],
    ["foto que no abre", ([x, ...l], base) => [{ ...x, image: `${base}/no` }, ...l]],
  ]) {
    const { codigo, salida } = await comparar(buena, await pagina(t, cambiar));
    assert.equal(codigo, 1, `${que}: ${salida}`);
  }
});

test("dos páginas que fallan igual no son iguales", async (t) => {
  const falla = (url) => url.searchParams.has("q");
  assert.equal((await comparar(await pagina(t, undefined, falla), await pagina(t, undefined, falla))).codigo, 1);
  assert.equal((await comparar(await pagina(t, () => []), await pagina(t, () => []))).codigo, 1);
});
