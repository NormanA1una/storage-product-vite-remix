// Compara lo que muestran dos copias de la página, cada una con su base: portada, carrito, todas las páginas, todas las
// categorías y varias búsquedas; y abre cada foto de la segunda. Solo lee. Sale con 1 si algo no es igual.
//   node scripts/comparar-catalogos.mjs <la de hoy> <la nueva> [--todo]
// --todo busca cada palabra de cada nombre: unos 200 MB de cada base. Sin él, una de cada diez.
const [una, otra, todo] = process.argv.slice(2);
if (!una || !otra) throw new Error("Faltan las dos direcciones");

const RUTAS = { "/": "routes/_layout._index", "/cart": "routes/_layout.cart", "/catalog": "routes/_layout.catalog" };
// Cada base ordena los espacios y guiones a su manera: «Botella 1L» y «Botella - 365ml» pueden cambiar de lugar.
const VECINOS = 3;

async function leer(base, ruta, datos = {}) {
  const url = new URL(ruta, base);
  for (const [k, v] of Object.entries(datos)) url.searchParams.set(k, v);
  url.searchParams.set("_data", RUTAS[ruta]);
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url} contestó ${r.status}`);
  const { dataLoader, categories } = await r.json();
  if (dataLoader.error && dataLoader.error.code !== "PGRST103") throw new Error(`${url}: ${dataLoader.error.message}`);
  return {
    cuantos: dataLoader.count,
    // Lo que se ve. Los espacios al inicio o al final del nombre no se ven.
    productos: (dataLoader.data ?? []).map((p) => ({
      nombre: p.name.trim(),
      ve: [p.name.trim(), Number(p.price), Number(p.price_discount ?? 0), p.tag, !!p.start_product, (p.image_description ?? "").trim()].join(" | "),
      foto: p.image,
    })),
    categorias: categories?.map((c) => `${c.slug} ${c.name}`),
  };
}

let vistas = 0;
const distintas = [];
const enOtroOrden = new Set();

/** `demas`: la segunda puede encontrar más. */
function revisar(que, a, b, demas = false) {
  const [m, n] = [a.productos.map((p) => p.ve), b.productos.map((p) => p.ve)];
  for (const p of m) if (!n.includes(p)) distintas.push(`${que}: falta «${p}»`);
  if (demas) return;
  if (a.cuantos !== b.cuantos || m.length !== n.length) distintas.push(`${que}: ${a.cuantos} y ${b.cuantos} productos, ${m.length} y ${n.length} filas`);
  if (JSON.stringify(a.categorias) !== JSON.stringify(b.categorias)) distintas.push(`${que}: otras categorías`);
  for (const p of n) if (!m.includes(p)) distintas.push(`${que}: sobra «${p}»`);
  m.forEach((p, i) => {
    const j = n.indexOf(p);
    if (j < 0 || j === i) return;
    if (Math.abs(i - j) > VECINOS) distintas.push(`${que}: «${a.productos[i].nombre}» pasa del lugar ${i + 1} al ${j + 1}`);
    else enOtroOrden.add(a.productos[i].nombre);
  });
}
async function comparar(ruta, datos) {
  const [a, b] = await Promise.all([leer(una, ruta, datos), leer(otra, ruta, datos)]);
  vistas++;
  revisar(`${ruta} ${JSON.stringify(datos ?? {})}`, a, b);
  return a;
}
/** Todas las páginas como una sola lista: así un cambio de orden no parece un producto que falta. */
async function completa(base, datos) {
  const primera = await leer(base, "/catalog", datos);
  // Una después de la última también: ahí la lista queda vacía.
  for (let page = 2; page <= Math.ceil((primera.cuantos ?? 0) / 19) + 1; page++) {
    const { productos } = await leer(base, "/catalog", { ...datos, page });
    // La primera de cada página repite la última de la anterior.
    if (productos.length && productos[0].ve !== primera.productos.at(-1).ve) throw new Error(`${base}: la página ${page} no sigue a la anterior`);
    primera.productos.push(...productos.slice(1));
  }
  return primera;
}
async function todasLasPaginas(datos, demas) {
  const [a, b] = await Promise.all([completa(una, datos), completa(otra, datos)]);
  vistas += 1 + Math.ceil((a.cuantos ?? 0) / 19);
  revisar(`/catalog ${JSON.stringify(datos)}`, a, b, demas);
  return [a, b];
}
async function deAPocos(lista, hacer) {
  const cola = [...lista];
  while (cola.length) await Promise.all(cola.splice(0, 4).map(hacer));
}
/** Las de la base vieja pueden ir escritas en la misma fila (data:). */
const abre = async (foto) => {
  if (!foto) return false;
  const r = await fetch(foto).catch(() => null);
  await r?.arrayBuffer();
  return !!r?.ok && (r.headers.get("content-type") ?? "").startsWith("image/");
};

const estrellas = await comparar("/");
const sugeridos = await comparar("/cart");
const [a, b] = await todasLasPaginas({});
const categorias = a.categorias ?? [];
if (!a.productos.length || !categorias.length) throw new Error("La primera no tiene productos o categorías: no hay qué comparar");
for (const c of categorias) await todasLasPaginas({ category: c.split(" ")[0] });
await comparar("/catalog", { category: "no-existe" });
await comparar("/catalog", { page: "x" });

const palabras = [...new Set(a.productos.flatMap((p) => p.nombre.toLowerCase().split(/\s+/)).filter(Boolean))];
const buscar = palabras.filter((_, i) => todo === "--todo" || i % 10 === 0).concat("RON", "%", "_", ",", "(", "ñ", "no hay nada así");
await deAPocos([...buscar.map((q) => ({ q })), { q: "a", category: categorias[0].split(" ")[0] }], (d) => todasLasPaginas(d));
// Con un espacio al final la nueva encuentra lo mismo o más.
await deAPocos(["aceite ", "lata "].map((q) => ({ q })), (d) => todasLasPaginas(d, true));

const rotasHoy = [];
await deAPocos(b.productos, async (p) => {
  if (await abre(p.foto)) return;
  if (await abre(a.productos.find((v) => v.ve === p.ve)?.foto)) distintas.push(`Sin foto: ${p.nombre}`);
  else rotasHoy.push(p.nombre);
});

console.log(`${a.productos.length} productos, ${categorias.length} categorías, ${estrellas.productos.length} destacados, ${sugeridos.productos.length} sugeridos, ${vistas} vistas, ${buscar.length} de ${palabras.length + 7} búsquedas.`);
if (enOtroOrden.size) console.log(`Cambian de lugar entre vecinos: ${[...enOtroOrden].join(", ")}.`);
if (rotasHoy.length) console.log(`Sin foto en las dos: ${rotasHoy.join(", ")}.`);
for (const d of distintas.slice(0, 50)) console.log(d);
console.log(distintas.length ? `${distintas.length} diferencias.` : "Los mismos productos en todas las vistas.");
process.exitCode = distintas.length ? 1 : 0;
