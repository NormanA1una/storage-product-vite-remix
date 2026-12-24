import { css } from "@emotion/css";
import { defer, LoaderFunctionArgs } from "@remix-run/node";
import { useLoaderData, useNavigation } from "@remix-run/react";
import { HeroCatalog } from "~/layouts/catalog/hero";
import { Products } from "~/layouts/products";
import { catalogo } from "~/utils/catalogo.server";

/* type QS_PRODUCT_TYPE = {
  sort: string[];
  populate: { image: { fields: string[] } };
  pagination: { start: number; limit: number };
  filters?: {
    category?: {
      $eq: string;
    };
    name?: {
      $contains: string;
    };
  };
}; */

export const loader = async (params: LoaderFunctionArgs) => {
  const requestUrl = params.request.url;
  console.log("🔍 GET productos del catálogo - URL completa:", requestUrl);

  const paramCategory = new URL(requestUrl).searchParams.get(
    "category"
  );

  const page = String(Math.max(1, parseInt(new URL(requestUrl).searchParams.get("page") || "1") || 1));

  let url = new URL(requestUrl);

  let { q } = Object.fromEntries(url.searchParams);

  console.log("📦 GET productos - Parámetros:", {
    category: paramCategory,
    page,
    query: q,
  });

  try {
    const [response, categoriesResponse] = await Promise.all([
      catalogo.buscar({ categoria: paramCategory, q, pagina: parseInt(page) }),
      catalogo.categorias(),
    ]);
    // Sin esto, una falla de la base se ve como «no hay coincidencias».
    // PGRST103 es una página que no existe: esa sí queda vacía.
    const error = response.error?.code === "PGRST103" ? null : response.error;
    if (error) throw error;
    // Sin categorías todavía se puede comprar.
    if (categoriesResponse.error) console.error("Error fetching categories:", categoriesResponse.error);

    const dataLoader = response;
    const categories = categoriesResponse.data || [];

    console.log("✅ GET productos - Respuesta recibida:", {
      count: dataLoader.count,
      dataLength: dataLoader.data?.length || 0,
      hasError: !!dataLoader.error,
      error: dataLoader.error,
    });
    return defer({ dataLoader, q, queryPage: page, categories });
  } catch (error) {
    console.error("❌ Error fetching data:", error);
    throw new Response("Error fetching data", { status: 500 });
  }
};

export default function Catalog() {
  const { dataLoader, q, queryPage, categories } = useLoaderData<typeof loader>();
  const navigation = useNavigation();
  const isLoading = navigation.state === "loading" || navigation.state === "submitting";

  console.log("🔍 Datos del loader:", {
    dataLoader: dataLoader.data,
    q,
    queryPage,
  });

  return (
    <div className={css({ position: "relative" })}>
      {isLoading && (
        <div
          className={css({
            position: "absolute",
            inset: 0,
            backgroundColor: "rgba(255, 255, 255, 0.6)",
            zIndex: 50,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            minHeight: "100vh",
          })}
        >
          <div
            className={css({
              padding: "24px",
              backgroundColor: "#fff",
              borderRadius: "12px",
              boxShadow: "0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "12px",
            })}
          >
            <div
              className={css({
                width: "40px",
                height: "40px",
                border: "4px solid #f3f3f3",
                borderTop: "4px solid #0E8499",
                borderRadius: "50%",
                animation: "spin 1s linear infinite",
                "@keyframes spin": {
                  "0%": { transform: "rotate(0deg)" },
                  "100%": { transform: "rotate(360deg)" },
                },
              })}
            />
            <p className={css({ color: "#0E8499", fontWeight: "bold" })}>Cargando...</p>
          </div>
        </div>
      )}
      <HeroCatalog />
      <Products dataLoader={dataLoader} q={q} queryPage={queryPage} categories={categories} />
    </div>
  );
}
