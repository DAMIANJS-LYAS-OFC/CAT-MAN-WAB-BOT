
import fs from "fs";
import path from "path";

const normalizeNumber = (value) =>
  String(value || "").replace(/[^0-9]/g, "");

export function createSubbotManager({
  connectSocket,
  disconnectSocket,
  sessionRoot = "./sessiones",
  maxSubbots = global.maxSubbots || 5
} = {}) {
  if (typeof connectSocket !== "function") {
    throw new Error("Subbots: falta la función connectSocket de index.js");
  }

  const subbots = new Map();
  const pending = new Map();

  function get(owner) {
    return subbots.get(normalizeNumber(owner)) || null;
  }

  function has(owner) {
    const number = normalizeNumber(owner);
    return subbots.has(number) || pending.has(number);
  }

  function count() {
    return subbots.size;
  }

  function list() {
    return [...subbots.values()].map((bot) => ({
      owner: bot.owner,
      type: bot.type,
      status: bot.status,
      sessionPath: bot.sessionPath,
      conn: bot.conn
    }));
  }

  async function create(owner, requestedBy = null) {
    const number = normalizeNumber(owner);

    if (!number) {
      throw new Error("Debes proporcionar un número válido.");
    }

    if (has(number)) {
      throw new Error("Este número ya tiene un subbot registrado o en creación.");
    }

    if (count() + pending.size >= maxSubbots) {
      throw new Error(`Se alcanzó el límite de ${maxSubbots} subbots.`);
    }

    const sessionPath = path.join(sessionRoot, "subbots", number);

    await fs.promises.mkdir(sessionPath, { recursive: true });

    const task = (async () => {
      const conn = await connectSocket({
        type: "Subbot",
        owner: number,
        requestedBy,
        sessionPath
      });

      if (!conn) {
        throw new Error("No se pudo iniciar el socket del subbot.");
      }

      conn.botConfig = {
        ...(conn.botConfig || {}),
        type: "Subbot",
        owner: number,
        sessionPath
      };

      const bot = {
        owner: number,
        type: "Subbot",
        requestedBy,
        sessionPath,
        conn,
        status: "connecting",
        createdAt: Date.now()
      };

      subbots.set(number, bot);
      return bot;
    })();

    pending.set(number, task);

    try {
      return await task;
    } finally {
      pending.delete(number);
    }
  }

  function register(owner, conn, extra = {}) {
    const number = normalizeNumber(owner);

    if (!number || !conn) {
      throw new Error("Se necesita un número y un socket válido.");
    }

    if (subbots.has(number)) {
      throw new Error("Ya existe un subbot con ese número.");
    }

    const sessionPath = extra.sessionPath ||
      path.join(sessionRoot, "subbots", number);

    conn.botConfig = {
      ...(conn.botConfig || {}),
      type: "Subbot",
      owner: number,
      sessionPath
    };

    const bot = {
      owner: number,
      type: "Subbot",
      requestedBy: extra.requestedBy || null,
      sessionPath,
      conn,
      status: extra.status || "connecting",
      createdAt: Date.now()
    };

    subbots.set(number, bot);
    return bot;
  }

  function updateStatus(owner, status) {
    const bot = get(owner);
    if (!bot) return false;

    bot.status = status;
    return true;
  }

  function remove(owner) {
    return subbots.delete(normalizeNumber(owner));
  }

  async function stop(owner) {
    const number = normalizeNumber(owner);
    const bot = get(number);

    if (!bot) return false;

    bot.status = "stopping";

    try {
      if (typeof disconnectSocket === "function") {
        await disconnectSocket(bot.conn);
      } else {
        bot.conn?.ws?.close?.();
      }
    } finally {
      subbots.delete(number);
    }

    return true;
  }

  async function stopAll() {
    const results = await Promise.allSettled(
      [...subbots.keys()].map((owner) => stop(owner))
    );

    return results;
  }

  return {
    create,
    register,
    get,
    has,
    count,
    list,
    updateStatus,
    remove,
    stop,
    stopAll,
    subbots,
    pending
  };
}
