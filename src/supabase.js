
import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://uxluxusxkrzimrwdqpzv.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_Ph7R5gwgzDBgDr1tvGPc4w_pHPfTt8j";

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);
