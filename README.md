# Welcome to Remix!

- 📖 [Remix docs](https://remix.run/docs)

## Development

Run the dev server:

```shellscript
npm run dev
```

## De dónde salen los productos

`app/utils/catalogo.server.ts` es el único archivo que lee la base. La variable `CATALOGO` elige cuál:

| `CATALOGO` | Base | Variables |
|---|---|---|
| vacía | La de siempre | `SUPABASE_URL`, `SUPABASE_PUBLIC_KEY` |
| `plataforma` | La tienda en la plataforma | `PLATAFORMA_URL`, `PLATAFORMA_LLAVE` (la pública), `PLATAFORMA_TIENDA` (el id de la tienda) |

Cambiarla en Vercel no basta: hay que publicar otra vez.

**Volver a la de siempre** vale por 5 días desde el último uso: Supabase pausa a los 7 una base gratis que nadie lee. Tiene los precios del día del cambio; antes de volver, en `vetcatalogo`, `scripts/catalog-copy.mjs compare` dice cuáles cambiaron.

Para comprobar que las dos muestran lo mismo se levanta una copia de la página con cada base y se corre esto. Baja unos 20 MB de cada una; con `--todo` busca cada palabra de cada nombre y son unos 200 MB, que cuentan en el límite del plan gratis:

```sh
node scripts/comparar-catalogos.mjs http://localhost:5199 http://localhost:5200
```

Pruebas: `npm test`.

## Deployment

First, build your app for production:

```sh
npm run build
```

Then run the app in production mode:

```sh
npm start
```

Now you'll need to pick a host to deploy it to.

### DIY

If you're familiar with deploying Node applications, the built-in Remix app server is production-ready.

Make sure to deploy the output of `npm run build`

- `build/server`
- `build/client`

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever css framework you prefer. See the [Vite docs on css](https://vitejs.dev/guide/features.html#css) for more information.
