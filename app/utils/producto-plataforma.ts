export type Fila = {
  id: string;
  name: string;
  category_id: string;
  image_paths: string[];
  alt_text: string | null;
  is_featured: boolean;
  /** Solo la principal. */
  presentaciones: { label: string; price: number; sale_price: number | null; stock: number | null }[];
};

/** Un producto de la plataforma, con la forma que esta página conoce. */
export function producto(fila: Fila, url: string): Product {
  const [presentacion] = fila.presentaciones;
  const foto = fila.image_paths[0];
  return {
    id: fila.id,
    // Con varias presentaciones se vende la principal, y hay que decir cuál es: el nombre va también al carrito y al WhatsApp.
    name: presentacion.label === "Única" ? fila.name : `${fila.name} - ${presentacion.label}`,
    category_id: fila.category_id,
    image: foto ? `${url}/storage/v1/object/public/catalog/${foto}` : "",
    image_description: fila.alt_text ?? "",
    price: Number(presentacion.price),
    price_discount: Number(presentacion.sale_price ?? 0),
    // Sin contar es que hay.
    tag: presentacion.stock === 0 ? "Agotado" : "Disponible",
    start_product: fila.is_featured,
    status: true,
  };
}
