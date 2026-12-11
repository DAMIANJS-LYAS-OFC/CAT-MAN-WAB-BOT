
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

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

function generateCode(codes) {
  const characters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  let code;

  do {
    code = Array.from(
      { length: 7 },
      () => characters[
        crypto.randomInt(0, characters.length)
      ]
    ).join("");
  } while (codes.some(
    item => item.code === code
  ));

  return code;
}

const handler = async (msg, { conn, args }) => {
  const chatId = msg.key.remoteJid;
  const senderId = msg.key.participant || msg.key.remoteJid;
  const senderNumber = String(senderId).replace(/[^0-9]/g, "");

  const isOwner = Array.isArray(global.owners) &&
    global.owners.some(([id]) =>
      String(id).replace(/[^0-9]/g, "") === senderNumber
    );

  if (!isOwner) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Este comando solo está disponible para los owners."
    }, { quoted: msg });
  }

  const daysText = String(args[0] || "").trim();

  if (!/^\d+$/.test(daysText)) {
    return conn.sendMessage(chatId, {
      text:
        "《✿》 Debes indicar una cantidad válida de días.\n\n" +
        "Ejemplo: .addtoken 30\n" +
        "Máximo: 999999 días."
    }, { quoted: msg });
  }

  const days = Number(daysText);

  if (!Number.isSafeInteger(days) || days < 1 || days > 999999) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Los días deben estar entre 1 y 999999."
    }, { quoted: msg });
  }

  const codes = readCodes();
  const code = generateCode(codes);

  const newCode = {
    code,
    days,
    used: false,
    createdBy: senderNumber,
    createdAt: Date.now(),
    expiresAt: null
  };

  codes.push(newCode);
  saveCodes(codes);

  return conn.sendMessage(chatId, {
    text:
      `《✿》 *Código creado*\n\n` +
      `Código: ${code}\n` +
      `Duración: ${days} días\n\n` +
      `Canjea con .codepremium ${code}`
  }, { quoted: msg });
};

handler.command = ["addtoken"];
handler.tags = ["owners"];
handler.help = ["addtoken <días>"];

module.exports = handler;
