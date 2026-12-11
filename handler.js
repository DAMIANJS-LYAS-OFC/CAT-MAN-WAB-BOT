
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

    function scan(dir) {
      for (const file of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, file.name);

        if (file.isDirectory()) {
          scan(full);
          continue;
        }

        if (!file.name.endsWith('.js')) continue;

        try {
          delete require.cache[require.resolve(full)];

          const plugin = require(full);

          if (typeof plugin !== 'function') continue;

          const commands = Array.isArray(plugin.command)
            ? plugin.command
            : [plugin.command];

          for (const command of commands) {
            if (command) {
              plugins.set(String(command).toLowerCase(), plugin);
            }
          }
        } catch (error) {
          console.error('Error cargando plugin:', full, error);
        }
      }
    }

    scan(pluginsPath);
  } finally {
    loading = false;
  }
}

export default async function handler(msg, conn, botConfig = {}) {
  if (!msg?.message) return;

  await loadPlugins();

  const chat = msg.key.remoteJid;
  const sender = msg.key.participant || chat;

  const senderNumber = sender
    .split('@')[0]
    .split(':')[0]
    .replace(/\D/g, '');

  const body =
    msg.message.conversation ||
    msg.message.extendedTextMessage?.text ||
    msg.message.imageMessage?.caption ||
    msg.message.videoMessage?.caption ||
    '';

  if (!body.startsWith(global.prefix)) return;

  const args = body.slice(global.prefix.length).trim().split(/\s+/);
  const command = (args.shift() || '').toLowerCase();

  if (!command) return;

  const plugin = plugins.get(command);
  if (!plugin) return;

  const isOwner = global.owners.some(
    ([id]) => String(id) === senderNumber
  );

  try {
    await plugin(msg, {
      conn,
      args,
      command,
      isOwner,
      isGroup: chat.endsWith('@g.us'),
      chat,
      sender,
      owner: botConfig.owner,
      tipo: botConfig.tipo
    });
  } catch (error) {
    console.error(`Error en .${command}:`, error);

    await conn.sendMessage(chat, {
      text: '《✿》 Ocurrió un error ejecutando el comando.'
    }, { quoted: msg });
  }
}
