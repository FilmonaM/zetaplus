import { createClient } from '@supabase/supabase-js';
const {url,key}=window.ZETA_CONFIG || {};
window.zetaClient=url && key ? createClient(url,key) : null;
