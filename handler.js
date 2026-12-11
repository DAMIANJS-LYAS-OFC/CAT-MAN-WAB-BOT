
// ╭━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╮
// │ ✿ ˚₊ 🐈‍⬛ CAT MAN - HANDLER  │
// ╰━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━╯

import './config.js';

import fs from 'fs';
import path from 'path';

const pluginsPath = path.resolve('./plugins');

const plugins = new Map();

let pluginsLoaded = false;

// Cargar plugins
async function loadPlugins() {
  if (pluginsLoaded) return;

  plugins.clear();

  if (!fs.existsSync(pluginsPath)) {
    fs.mkdirSync(pluginsPath, { recursive: true });
  }

  async function scan(directory) {
    const files = fs.readdirSync(directory, {
      withFileTypes: true
    });

    for (const file of files) {
      const fullPath = path.join(directory, file.name);

      if (file.isDirectory()) {
        await scan(fullPath);
        continue;
      }

      if (!file.name.endsWith('.js')) continue;

      try {
        const plugin = await import(
          `${fullPath}?update=${fs.statSync(fullPath).mtimeMs}`
        );

        const command = plugin.command;

        if (!command || typeof plugin.default !== 'function') {
          continue;
        }

        const commands = Array.isArray(command)
          ? command
          : [command];

        for (const name of commands) {
          plugins.set(String(name).toLowerCase(), plugin.default);
        }

      } catch (error) {
        console.error(
          `Error cargando plugin ${file.name}:`,
          error
        );
      }
    }
  }

  await scan(pluginsPath);

  pluginsLoaded = true;

  console.log(`Plugins cargados: ${plugins.size}`);
}

// Resolver JID usando la información disponible
async function resolveJid(message, conn) {
  const key = message.key || {};

  const remoteJid = key.remoteJid || '';
  const participant = key.participant || '';

  if (!remoteJid.includes('@lid') &&
      !participant.includes('@lid')) {
    return {
      chat: remoteJid,
      sender: participant || remoteJid
    };
  }

  let sender = participant || remoteJid;

  try {
    const lid = sender.includes('@lid')
      ? sender
      : remoteJid;

    const mapping = await conn.signalRepository?.lidMapping?.getPNForLID?.(
      lid
    );

    if (mapping) {
      sender = mapping;
    }
  } catch (error) {
    console.error('Error resolviendo LID:', error.message);
  }

  return {
    chat: remoteJid,
    sender
  };
}

// Handler principal
export default async function handler(
  message,
  conn,
  botConfig = {}
) {
  if (!message?.message || !conn) return;

  await loadPlugins();

  const { tipo, owner } = botConfig;

  const { chat, sender } = await resolveJid(
    message,
    conn
  );

  const messageType = Object.keys(message.message)[0];

  const body =
    message.message.conversation ||
    message.message.extendedTextMessage?.text ||
    message.message.imageMessage?.caption ||
    message.message.videoMessage?.caption ||
    message.message.documentMessage?.caption ||
    '';

  if (!body) return;

  const prefix = global.prefix || '.';

  if (!body.startsWith(prefix)) return;

  const args = body.slice(prefix.length).trim().split(/\s+/);

  const command = (args.shift() || '').toLowerCase();

  if (!command) return;

  const text = args.join(' ');

  const isOwner = (global.owners || []).some(
    ([number]) => String(number) === sender.split('@')[0]
  );

  const plugin = plugins.get(command);

  if (!plugin) {
    return;
  }

  const context = {
    conn,
    message,
    chat,
    sender,
    owner,
    tipo,
    command,
    args,
    text,
    isOwner,
    prefix,
    messageType
  };

  try {
    await plugin(message, context);
  } catch (error) {
    console.error(
      `Error ejecutando .${command}:`,
      error
    );

    await conn.sendMessage(chat, {
      text: '《✿》 Ocurrió un error ejecutando este comando.'
    }, {
      quoted: message
    });
  }
}
