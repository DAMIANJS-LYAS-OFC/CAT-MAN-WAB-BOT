
import './config.js';

import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

const plugins = new Map();
const pluginsPath = path.resolve('./plugins');

let loading = false;

async function loadPlugins() {
  if (loading) return;

  loading = true;
  plugins.clear();

  try {
    if (!fs.existsSync(pluginsPath)) {
      fs.mkdirSync(pluginsPath, { recursive: true });
    }

    function scan(directory) {
      const files = fs.readdirSync(directory, {
        withFileTypes: true
      });

      for (const file of files) {
        const fullPath = path.join(directory, file.name);

        if (file.isDirectory()) {
          scan(fullPath);
          continue;
        }

        if (!file.name.endsWith('.js')) continue;

        try {
          delete require.cache[require.resolve(fullPath)];

          const handler = require(fullPath);

          if (typeof handler !== 'function') continue;

          const commands = Array.isArray(handler.command)
            ? handler.command
            : [handler.command];

          for (const command of commands) {
            if (!command) continue;

            plugins.set(
              String(command).toLowerCase(),
              handler
            );
          }
        } catch (error) {
          console.error(
            `Error cargando ${file.name}:`,
            error
          );
        }
      }
    }

    scan(pluginsPath);

    console.log(`Plugins cargados: ${plugins.size}`);
  } finally {
    loading = false;
  }
}

export async function reloadPlugins() {
  await loadPlugins();
}

export default async function handler(msg, conn, botConfig = {}) {
  if (!msg?.message || !conn) return;

  await loadPlugins();

  const chatId = msg.key.remoteJid;
  const isGroup = chatId?.endsWith('@g.us');

  const senderId =
    msg.key.participant ||
    msg.key.remoteJid;

  const senderNum = senderId
    ?.split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '');

  const body =
    msg.message.conversation ||
    msg.message.extendedTextMessage?.text ||
    msg.message.imageMessage?.caption ||
    msg.message.videoMessage?.caption ||
    '';

  if (!body) return;

  const prefix = global.prefix || '.';

  if (!body.startsWith(prefix)) return;

  const args = body.slice(prefix.length).trim().split(/\s+/);

  const command = (args.shift() || '').toLowerCase();

  if (!command) return;

  const plugin = plugins.get(command);

  if (!plugin) return;

  const isOwner = (global.owners || []).some(
    ([id]) => String(id) === senderNum
  );

  const context = {
    conn,
    args,
    command,
    text: args.join(' '),
    isOwner,
    isGroup,
    chat: chatId,
    sender: senderId,
    owner: botConfig.owner,
    tipo: botConfig.tipo
  };

  try {
    await plugin(msg, context);
  } catch (error) {
    console.error(`Error en comando ${command}:`, error);

    await conn.sendMessage(chatId, {
      text: '《✿》 Ocurrió un error ejecutando el comando.'
    }, { quoted: msg });
  }
}
