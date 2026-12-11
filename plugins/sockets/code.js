
const handler = async (msg, { conn, args, subbots }) => {
  const chatId = msg.key.remoteJid;
  const senderId = msg.key.participant || msg.key.remoteJid;
  const senderNum = String(senderId).replace(/[^0-9]/g, "");
  const botConfig = conn.botConfig || {};

  const isMain = botConfig.type === "Principal" ||
    global.tipo === "Principal";

  const isOwner = Array.isArray(global.owners) &&
    global.owners.some(([id]) =>
      String(id).replace(/[^0-9]/g, "") === senderNum
    );

  if (!isMain || !isOwner) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Este comando solo está disponible para los owners del bot principal."
    }, { quoted: msg });
  }

  if (!subbots) {
    return conn.sendMessage(chatId, {
      text: "《✿》 El administrador de subbots no está conectado."
    }, { quoted: msg });
  }

  const number = String(args[0] || "").replace(/[^0-9]/g, "");

  if (!number || number.length < 8) {
    return conn.sendMessage(chatId, {
      text: "《✿》 Uso correcto: .code 549XXXXXXXXX"
    }, { quoted: msg });
  }

  try {
    const bot = await subbots.create(number, senderNum);

    return conn.sendMessage(chatId, {
      text:
        `《✿》 *SUBBOT INICIADO*\n\n` +
        `Número: ${number}\n` +
        `Estado: ${bot.status}\n\n` +
        `La conexión fue iniciada.`
    }, { quoted: msg });

  } catch (error) {
    return conn.sendMessage(chatId, {
      text: `《✿》 Error al iniciar el subbot:\n${error.message}`
    }, { quoted: msg });
  }
};

handler.command = ["code"];
handler.tags = ["sockets"];
handler.help = ["code <número>"];

module.exports = handler;
