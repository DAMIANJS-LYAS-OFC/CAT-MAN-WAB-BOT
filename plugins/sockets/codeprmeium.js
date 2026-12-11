
const fs = require("fs");
const path = require("path");

const codesFile = path.join(
  process.cwd(),
  "sessiones",
  "premium-codes.json"
);

function readCodes() {
  try {
    if (!fs.existsSync(codesFile)) return [];

    const data = JSON.parse(
      fs.readFileSync(codesFile, "utf8")
    );

    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveCodes(codes) {
  fs.mkdirSync(path.dirname(codesFile), {
    recursive: true
  });

  fs.writeFileSync(
    codesFile,
    JSON.stringify(codes, null, 2),
    "utf8"
  );
}

function getSenderNumber(msg) {
  const sender = msg.key.participant || msg.key.remoteJid;
  return String(sender).replace(/[^0-9]/g, "");
}

function getCodeFromArgs(args) {
  return String(args[0] || "").trim().toUpperCase();
}

const handler = async (msg, { conn, args, premiums }) => {
  const chatId = msg.key.remoteJid;
  const code = getCodeFromArgs(args);
  const senderNumber = getSenderNumber(msg);

  if (!code) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Uso correcto:\n.codepremium RFA528P"
    }, { quoted: msg });
  }

  if (!premiums) {
    return conn.sendMessage(chatId, {
      text: "《✿》 El administrador premium no está disponible."
    }, { quoted: msg });
  }

  const codes = readCodes();
  const token = codes.find(
    item => String(item.code).toUpperCase() === code
  );

  if (!token) {
    return conn.sendMessage(chatId, {
      text: "《✿》 El código ingresado no existe."
    }, { quoted: msg });
  }

  if (token.used) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Este código ya fue utilizado."
    }, { quoted: msg });
  }

  if (!Number.isFinite(token.days) || token.days <= 0) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Este código tiene una duración inválida."
    }, { quoted: msg });
  }

  if (token.expiresAt && Date.now() > token.expiresAt) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Este código ha expirado."
    }, { quoted: msg });
  }

  if (premiums.has(senderNumber)) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Ya tienes un bot premium registrado."
    }, { quoted: msg });
  }

  // Reservar el código antes de iniciar la conexión.
  token.used = true;
  token.usedBy = senderNumber;
  token.usedAt = Date.now();
  saveCodes(codes);

  try {
    const bot = await premiums.create(senderNumber, senderNumber);

    const expiresAt = Date.now() + token.days * 24 * 60 * 60 * 1000;

    token.premium = {
      owner: senderNumber,
      days: token.days,
      activatedAt: Date.now(),
      expiresAt
    };

    saveCodes(codes);

    return conn.sendMessage(chatId, {
      text:
        `《✿》 *PREMIUM ACTIVADO*\n\n` +
        `Código: ${code}\n` +
        `Número: ${senderNumber}\n` +
        `Duración: ${token.days} días\n` +
        `Vencimiento: ${new Date(expiresAt).toLocaleString("es-AR")}\n` +
        `Estado: ${bot.status}`
    }, { quoted: msg });

  } catch (error) {
    // Si la conexión falla, el código vuelve a estar disponible.
    token.used = false;
    delete token.usedBy;
    delete token.usedAt;
    delete token.premium;
    saveCodes(codes);

    return conn.sendMessage(chatId, {
      text: `《✿》 No se pudo activar el premium:\n${error.message}\n\nEl código fue liberado.`
    }, { quoted: msg });
  }
};

handler.command = ["codepremium"];
handler.tags = ["sockets"];
handler.help = ["codepremium <código>"];

module.exports = handler;
