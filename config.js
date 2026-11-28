// Impostazioni del sito. La anon key è pubblica per progettazione:
// la sicurezza è garantita dalle policy RLS di schema.sql.
// NON inserire MAI qui la chiave "service_role".
const CONFIG = {
  supabaseUrl: 'https://lkkfaesdxdwzfwptwroj.supabase.co',
  supabaseKey: 'sb_publishable_U__n7Bww9j0oKp0VkGjSOg_6KBTaJ-t',
  nome: 'La mia attività',
  inizio: 9,            // primo orario (ora)
  fine: 18,             // fine giornata (ora)
  giorni: [1, 2, 3, 4, 5] // 0=dom, 1=lun ... 6=sab
};
