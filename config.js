// La chiave "publishable" (o anon) è pubblica per progettazione: i dati sono protetti dalle regole di schema.sql.
// NON inserire MAI la chiave "secret" / "service_role".
const CONFIG = {
  supabaseUrl: 'https://lkkfaesdxdwzfwptwroj.supabase.co',
  supabaseKey: 'sb_publishable_U__n7Bww9j0oKp0VkGjSOg_6KBTaJ-t',
  nome: 'La mia attività',
  // Devono coincidere con la funzione is_owner() in schema.sql
  titolari: ['pedrettiaurora08@gmail.com', 'francy.ped10@gmail.com']
};
