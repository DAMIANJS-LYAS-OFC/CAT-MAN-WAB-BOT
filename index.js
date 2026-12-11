
import './config.js';

import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  Browsers,
  DisconnectReason
} from 'baileys';

import handler from './handler.js';

import {
  registerSubbot,
  removeSubbot,
  subbots
} from './lib/subbots.js';

import {
  registerPremium,
  removePremium,
  premiumBots
} from './lib/botpremium.js';

import fs from 'fs';
import path from 'path';

const sessionRoot = path.resolve('./sessiones');

let mainSocket = null;
const reconnecting = new Set();

function getNumber(jid = '') {
  return jid.split('@')[0].split(':')[0].replace(/\D/g, '');
}

async function connectBot({
  type = 'Principal',
  owner = '',
  session,
  onReady
}) {
  const sessionPath = path.join(sessionRoot, session);

  fs.mkdirSync(sessionPath, { recursive: true });

  const { state, saveCreds } =
    await useMultiFileAuthState(sessionPath);

  const { version } = await fetchLatestBaileysVersion();

  const conn = makeWASocket({
    version,
    auth: state,
    browser: Browsers.ubuntu('Chrome'),
    printQRInTerminal: false,
    markOnlineOnConnect: true,
    syncFullHistory: false
  });

  conn.botConfig = {
    tipo: type,
    owner: String(owner || '')
  };

  conn.ev.on('creds.update', saveCreds);

  conn.ev.on('connection.update', async update => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log(`[${type}] QR disponible para vincular.`);
    }

    if (connection === 'open') {
      const number = getNumber(conn.user?.id || '');

      conn.botConfig.owner = number;

      reconnecting.delete(session);

      console.log(`[${type}] Conectado: ${number}`);

      if (onReady) onReady(conn);
    }

    if (connection === 'close') {
      const status =
        lastDisconnect?.error?.output?.statusCode;

      if (status === DisconnectReason.loggedOut) {
        reconnecting.delete(session);
        console.log(`[${type}] Sesión cerrada. Debe vincularse nuevamente.`);
        return;
      }

      if (!reconnecting.has(session)) {
        reconnecting.add(session);

        setTimeout(async () => {
          reconnecting.delete(session);

          try {
            const newConn = await connectBot({
              type,
              owner,
              session,
              onReady
            });

            if (type === 'Principal') mainSocket = newConn;
          } catch (error) {
            console.error(`[${type}] Error reconectando:`, error);
          }
        }, global.reconnectDelayMs);
      }
    }
  });

  conn.ev.on('messages.upsert', async ({ messages, type: eventType }) => {
    if (eventType !== 'notify') return;

    for (const msg of messages) {
      if (!msg.message) continue;

      try {
        await handler(msg, conn, conn.botConfig);
      } catch (error) {
        console.error(`[${type}] Error en handler:`, error);
      }
    }
  });

  return conn;
}

// BOT PRINCIPAL
async function startMain() {
  mainSocket = await connectBot({
    type: 'Principal',
    session: 'principal'
  });

  return mainSocket;
}

// SUBBOTS
export async function startSubbot(owner) {
  const number = String(owner).replace(/\D/g, '');

  if (!number) throw new Error('Owner inválido');

  if (subbots.has(number)) {
    throw new Error('Este subbot ya está registrado');
  }

  const conn = await connectBot({
    type: 'Subbot',
    owner: number,
    session: path.join('subbots', number)
  });

  registerSubbot(number, conn);

  return conn;
}

// PREMIUM
export async function startPremium(owner) {
  const number = String(owner).replace(/\D/g, '');

  if (!number) throw new Error('Owner inválido');

  if (premiumBots.has(number)) {
    throw new Error('Este premium ya está registrado');
  }

  const conn = await connectBot({
    type: 'Premium',
    owner: number,
    session: path.join('premium', number)
  });

  registerPremium(number, conn);

  return conn;
}

export function getMainBot() {
  return mainSocket;
}

// INICIO
console.log('Iniciando CAT MAN WAB...');
startMain().catch(console.error);
