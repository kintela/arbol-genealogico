export const MENSAJES_DE_EMAIL = {
  falta: "Escribe tu email.",
  no_valido: "El email no tiene un formato válido.",
} as const;

export const SIN_CONEXION = "No hemos podido conectar. Comprueba tu conexión.";

export const MENSAJES_DE_CONTRASENA = {
  falta: "Escribe una contraseña.",
  corta: "La contraseña es demasiado corta: escribe al menos 8 caracteres.",
  larga: "La contraseña es demasiado larga. Usa 72 caracteres como máximo; las eñes, las tildes y los emojis ocupan más.",
  no_coinciden: "Las contraseñas no coinciden.",
} as const;

export const MENSAJES_DE_ENTRADA = {
  credenciales: "El email o la contraseña no son correctos.",
  limite: "Demasiados intentos. Espera unos minutos y vuelve a probar.",
  sin_conexion: SIN_CONEXION,
} as const;

export const FALTA_LA_CONTRASENA_AL_ENTRAR = "Escribe tu contraseña.";

export const SESION_SIN_CERRAR = "No hemos podido cerrar la sesión: puede que siga abierta. Comprueba tu conexión.";
