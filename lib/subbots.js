
// ╭━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╮
// │ ✿ ˚₊ BOTS- SUBBOTS  │
// ╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

import path from 'path';

// Registro de subbots activos
export const subbots = new Map();

// Crear configuración individual
export function createSubbotConfig(owner) {
  return {
    tipo: 'Subbot',
    owner: String(owner).replace(/\D/g, '')
  };
}

// Obtener directorio de sesión
export function getSubbotSession(owner) {
  const number = String(owner).replace(/\D/g, '');

  return path.resolve(
    './sessiones/subbots',
    number
  );
}

// Registrar subbot
export function registerSubbot(owner, conn) {
  const number = String(owner).replace(/\D/g, '');

  if (!number || !conn) {
    throw new Error('Datos del subbot inválidos');
  }

  subbots.set(number, {
    conn,
    config: createSubbotConfig(number)
  });

  return subbots.get(number);
}

// Obtener subbot
export function getSubbot(owner) {
  const number = String(owner).replace(/\D/g, '');

  return subbots.get(number) || null;
}

// Eliminar subbot del registro
export function removeSubbot(owner) {
  const number = String(owner).replace(/\D/g, '');

  return subbots.delete(number);
}

// Obtener todos los subbots activos
export function getAllSubbots() {
  return [...subbots.values()];
}

// Cantidad de subbots activos
export function getSubbotsCount() {
  return subbots.size;
}
