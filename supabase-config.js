const SUPABASE_URL = 'https://uohtcvlbabokcwchkkte.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_71dykydOtVWZA0nMoiTxWg_dGSPZV7F';

const supabaseClient = window.supabase
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;
