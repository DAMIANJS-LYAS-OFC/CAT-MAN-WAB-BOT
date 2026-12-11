
// ╭━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╮
// │ ✿ ˚₊ 🐈‍⬛ CAT MAN WAB - INDEX │
// ╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

import './config.js';

import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  Browsers,
  DisconnectReason
} from 'baileys';

import handler from './handler.js';

import fs from 'fs';
import path from 'path';

// Configuración del bot principal
const SESSION_PATH = path.resolve('./sessiones/principal');

let conn = null;
let starting = false;
let reconnectTimer = null;

// Obtener el número del JID
function getNumber(jid = '') {
  return jid
    .split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '');
}

// Iniciar bot principal
async function startBot() {
  if (starting) return conn;

  starting = true;

  try {
    // Crear sesiones automáticamente
    fs.mkdirSync(SESSION_PATH, { recursive: true });

    // Sistema de autenticación
    const { state, saveCreds } =
      await useMultiFileAuthState(SESSION_PATH);

    // Obtener versión de WhatsApp
    const { version } =
      await fetchLatestBaileysVersion();

    // Crear socket principal
    conn = makeWASocket({
      version,
      auth: state,
      browser: Browsers.ubuntu('Chrome'),
      printQRInTerminal: true,
      markOnlineOnConnect: true,
      syncFullHistory: false
    });

    // Identidad individual
    conn.botConfig = {
      tipo: 'Principal',
      owner: ''
    };

    // Guardar credenciales
    conn.ev.on('creds.update', saveCreds);

    // Eventos de conexión
    conn.ev.on('connection.update', async (update) => {
      const { connection, lastDisconnect } = update;

      if (connection === 'open') {
        conn.botConfig.owner = getNumber(
          conn.user?.id || ''
        );

        console.log('╭━━━━━━━━━━━━━━━━━━━━━━╮');
        console.log('│ ✿ CAT MAN WAB ✿      │');
        console.log('╰━━━━━━━━━━━━━━━━━━━━━━╯');

        console.log('Estado: Conectado');
        console.log('Tipo: Principal');
        console.log('Owner:', conn.botConfig.owner);
      }

      if (connection === 'close') {
        const statusCode =
          lastDisconnect?.error?.output?.statusCode;

        console.log('Conexión principal cerrada.');

        if (statusCode === DisconnectReason.loggedOut) {
          console.log('La sesión fue cerrada desde WhatsApp.');
          console.log('Debes volver a vincular el bot.');
          return;
        }

        if (reconnectTimer) {
          clearTimeout(reconnectTimer);
        }

        console.log('Intentando reconectar...');

        reconnectTimer = setTimeout(() => {
          startBot();
        }, global.reconnectDelayMs);
      }
    });

    // Recibir mensajes
    conn.ev.on('messages.upsert', async ({ messages, type }) => {
      if (type !== 'notify') return;

      for (const message of messages) {
        if (!message.message) continue;

        try {
          await handler(message, conn, {
            tipo: conn.botConfig.tipo,
            owner: conn.botConfig.owner
          });
        } catch (error) {
          console.error(
            'Error procesando mensaje:',
            error
          );
        }
      }
    });

    return conn;

  } catch (error) {
    console.error('Error iniciando CAT MAN:', error);

    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
    }

    reconnectTimer = setTimeout(() => {
      startBot();
    }, global.reconnectDelayMs);

  } finally {
    starting = false;
  }
}

// Obtener socket principal
export function getBot() {
  return conn;
}

// Iniciar proyecto
startBot();
