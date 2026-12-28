import { createClient, type PostgrestSingleResponse } from "@supabase/supabase-js";

import { producto, type Fila } from "./producto-plataforma";

// De dónde salen los productos. La variable CATALOGO elige la base:
//   vacía            la de siempre (SUPABASE_URL, SUPABASE_PUBLIC_KEY)
//   "plataforma"     la tienda en la plataforma (PLATAFORMA_URL, PLATAFORMA_LLAVE, PLATAFORMA_TIENDA)
// Cómo volver a la de siempre, y hasta cuándo se puede: README.md.

const POR_PAGINA = 19;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Lista = PostgrestSingleResponse<Product[]>;
export type Busqueda = { categoria: string | null; q?: string; pagina: number };
type Catalogo = {
  estrellas(): Promise<Lista>;
  sugeridos(): Promise<Lista>;
  buscar(b: Busqueda): Promise<Lista>;
  categorias(): Promise<PostgrestSingleResponse<Category[]>>;
};

function variable(nombre: string): string {
  const valor = process.env[nombre]?.trim();
  if (!valor) throw new Error(`Falta la variable de entorno ${nombre}`);
  return valor;
}

const cliente = (url: string, llave: string) =>
  createClient(url, llave, { auth: { persistSession: false } });

/** Trae uno de más: la primera de una página repite la última de la anterior. */
const rango = (pagina: number): [number, number] => [(pagina - 1) * POR_PAGINA, pagina * POR_PAGINA];

function deSiempre(): Catalogo {
  const db = cliente(variable("SUPABASE_URL"), variable("SUPABASE_PUBLIC_KEY"));
  return {
    estrellas: async () =>
      db.from("products").select().eq("start_product", true).neq("suggested", true).order("name", { ascending: true }),
    sugeridos: async () => db.from("products").select().eq("suggested", true).order("name", { ascending: true }),
    async buscar({ categoria, q, pagina }) {
      let query = db.from("products").select("*, category:categories(*)", { count: "exact" });
      if (categoria && UUID.test(categoria)) query = query.eq("category_id", categoria);
      else if (categoria) query = query.eq("category.slug", categoria).not("category", "is", null);
      if (q) query = query.ilike("name", `%${q}%`);
      const r = await query.order("name", { ascending: true }).range(...rango(pagina));
      return { ...r, data: r.data?.map((p) => ({ ...p, price: Number(p.price) })) ?? null } as Lista;
    },
    categorias: async () => db.from("categories").select("*").order("name", { ascending: true }),
  };
}

function deLaPlataforma(): Catalogo {
  const url = variable("PLATAFORMA_URL").replace(/\/+$/, "");
  const tienda = variable("PLATAFORMA_TIENDA");
  const db = cliente(url, variable("PLATAFORMA_LLAVE"));
  // Las vistas traen todas las tiendas publicadas: siempre se pide solo esta. De cada producto se muestra la presentación
  // principal.
  const productos = (count?: "exact") =>
    db
      .from("storefront_products")
      .select(
        "id, name, category_id, image_paths, alt_text, is_featured, presentaciones:storefront_presentations!inner(label, price, sale_price, stock), category:storefront_categories!inner(slug)",
        { count },
      )
      .eq("store_id", tienda)
      .eq("presentaciones.is_default", true)
      .order("name", { ascending: true })
      .order("id", { ascending: true });
  const lista = (r: PostgrestSingleResponse<unknown>) =>
    ({ ...r, data: (r.data as Fila[] | null)?.map((f) => producto(f, url)) ?? null }) as Lista;
  const categorias = async () =>
    // «Sin categoría» es de la plataforma: no se ofrece como filtro.
    db.from("storefront_categories").select("id, name, slug").eq("store_id", tienda).eq("is_system", false).order("name", { ascending: true });
  return {
    estrellas: async () => lista(await productos().eq("is_featured", true).eq("is_suggested", false)),
    sugeridos: async () => lista(await productos().eq("is_suggested", true)),
    async buscar({ categoria, q: escrito, pagina }) {
      // Los nombres no terminan en espacio aquí, y el teclado del teléfono suele agregar uno.
      const q = escrito?.trim();
      let query = productos("exact");
      if (categoria) query = query.eq(UUID.test(categoria) ? "category_id" : "category.slug", categoria);
      if (q) query = query.ilike("name", `%${q}%`);
      const r = lista(await query.range(...rango(pagina)));
      // En pausa, o con otro id, la tienda no da error: da una lista vacía, y se leería «no hay coincidencias».
      if (r.count === 0) {
        const c = await categorias();
        if (!c.error && c.data.length === 0) throw new Error("La tienda no muestra nada: está en pausa o PLATAFORMA_TIENDA no es la suya");
      }
      return r;
    },
    categorias,
  };
}

export function elegir(cual = process.env.CATALOGO?.trim()): Catalogo {
  if (!cual) return deSiempre();
  if (cual === "plataforma") return deLaPlataforma();
  // Mal escrita no debe caer en la otra base sin que nadie lo note.
  throw new Error(`CATALOGO="${cual}" no existe: déjala vacía o escribe "plataforma"`);
}

export const catalogo = elegir();
