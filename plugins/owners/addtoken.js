
import '../../config.js';

export const command = ['addtoken'];

export default async function addtoken(message, ctx) {
  const {
    conn,
    chat,
    sender,
    args,
    isOwner
  } = ctx;

  // Verificar propietario autorizado
  if (!isOwner) {
    return conn.sendMessage(chat, {
      text: '《✿》 Este comando solo está disponible para los owners.'
    }, { quoted: message });
  }

  const number = (args[0] || '').replace(/\D/g, '');

  if (!number || number.length < 8 || number.length > 15) {
    return conn.sendMessage(chat, {
      text: '《✿》 Uso correcto: .addtoken 549XXXXXXXXX'
    }, { quoted: message });
  }

  // Comprobar si ya existe
  const exists = global.owners.some(
    ([owner]) => String(owner) === number
  );

  if (exists) {
    return conn.sendMessage(chat, {
      text: '《✿》 Este número ya es owner.'
    }, { quoted: message });
  }

  // Agregar nuevo owner
  global.owners.push([
    number,
    '『New Owner』',
    true
  ]);

  return conn.sendMessage(chat, {
    text: `《✿》 Nuevo owner agregado correctamente.\n\nNúmero: ${number}`
  }, { quoted: message });
}
