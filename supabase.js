const SUPABASE_URL = 'uohtcvlbabokcwchkkte';
const SUPABASE_ANON_KEY = 'COLLE_TA_CLE_ANON_PUBLIQUE_ICI';

const supabaseClient = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;