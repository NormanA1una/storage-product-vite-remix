import { createClient } from "@supabase/supabase-js";

if (!process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLIC_KEY) {
  throw new Error("Faltan variables de entorno de Supabase");
}

export default createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_PUBLIC_KEY,
);
