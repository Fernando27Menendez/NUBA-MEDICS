export function errorInicioSesion(error: { code?: string; name?: string; status?: number } | null) {
  if (error?.name === 'AuthRetryableFetchError' || error?.status === 0)
    return 'No se pudo conectar con Supabase Auth. Revisa la conexión del servidor e inténtalo nuevamente. Código: AUTH_CONNECTION.';
  switch (error?.code) {
    case 'invalid_credentials':
      return 'Supabase rechazó el correo o la contraseña. Usa los datos del usuario creado en Authentication. Código: invalid_credentials.';
    case 'email_not_confirmed':
      return 'Confirma el correo de esta cuenta antes de iniciar sesión. Código: email_not_confirmed.';
    case 'over_request_rate_limit':
    case 'over_email_send_rate_limit':
      return 'Supabase ha limitado temporalmente las solicitudes. Espera unos minutos antes de volver a intentar. Código: AUTH_RATE_LIMIT.';
    case 'email_provider_disabled':
      return 'El inicio de sesión por correo está deshabilitado en el proyecto Supabase. Código: AUTH_PROVIDER_DISABLED.';
    default:
      return 'Supabase no pudo completar el acceso. No se ha confirmado un problema con tu contraseña. Código: AUTH_UNAVAILABLE.';
  }
}
