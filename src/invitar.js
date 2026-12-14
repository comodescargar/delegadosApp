// Correo de invitación: se le pide a Supabase el mismo correo de acceso (enlace + código) para la persona invitada.
// Usa un cliente aparte que no guarda sesión, para no tocar la sesión de quien invita.
import { createClient } from '@supabase/supabase-js';

export function crearEnvioInvitaciones(url, clave, { crear = createClient } = {}) {
  let cliente = null;
  const auth = () => (cliente ??= crear(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'delegado-invitar', flowType: 'implicit' },
  })).auth;

  // Devuelve null si el correo ha salido, o un texto en español con el motivo si no.
  return async function enviar(email, volverA) {
    try {
      const { error } = await auth().signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: volverA } });
      return error ? explicarError(error) : null;
    } catch (e) {
      return explicarError(e);
    }
  };
}

export function explicarError(error) {
  const m = String(error?.message || error || '');
  const espera = m.match(/after (\d+) seconds?/i);
  if (espera) return `Hace un momento ya se le envió un correo. Espera ${espera[1]} segundos y pulsa «Reenviar».`;
  if (error?.code === 'over_email_send_rate_limit' || /rate limit/i.test(m)) return 'Se han enviado demasiados correos seguidos. Espera un rato y pulsa «Reenviar».';
  if (/invalid/i.test(m) && /email/i.test(m)) return 'El email no es válido.';
  if (/sending|smtp|mail/i.test(m) || error?.status >= 500) return 'El servidor de correo no lo ha podido enviar. Usa «Compartir» para mandarle el aviso por WhatsApp.';
  if (/fetch|network/i.test(m)) return 'No hay conexión. Pulsa «Reenviar» cuando vuelva la cobertura.';
  return m || 'Error desconocido.';
}

export function textoInvitacion({ email, club, equipo, rol, url }) {
  const donde = equipo ? `como ${rol.toLowerCase()} de ${equipo}` : 'en la administración del club';
  return `Hola. Te he dado acceso a la app de delegados${club ? ` del ${club}` : ''} ${donde}.\n\n`
    + `1. Abre ${url}\n2. Ve a «Club» y escribe tu email: ${email}\n3. Te llegará un correo con un botón y un código para entrar (si no lo ves, mira en Spam o Promociones).`;
}
