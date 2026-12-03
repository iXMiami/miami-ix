// Miami iX · Portal de clientes · configuração
// A chave abaixo é a PUBLISHABLE (pública). Ela pode ficar no site:
// quem protege os dados são as regras de segurança (RLS) do banco.
// NUNCA coloque aqui a chave secret / service_role.
window.PORTAL_CONFIG = {
  url: 'https://yalsbvpprodoyitkikff.supabase.co',
  key: 'sb_publishable_xZ3m9c07A7NToo4AhmY0Vg_wIuCxlm3',
  adminEmail: 'marcos@miamisocieta.com',
  bucket: 'portal',
  maxFileMB: 50,        // limite por arquivo no plano grátis do Supabase
  maxAudioSeconds: 300  // áudio de até 5 minutos
};
