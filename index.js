
const TelegramBot = require('node-telegram-bot-api');
const fs = require('fs');

const TOKEN = '8286801873:AAEKBxGZJfupgu4WVqJe3eNiORD4LKeJu7k';
const bot = new TelegramBot(TOKEN, { polling: true });

const users = {};
const SESSION_TIMEOUT = 5 * 60 * 1000; // 5 minutos
const csvFile = 'aliados.csv';
const OWNER_ID = 8155287125;

// Crear CSV si no existe
if (!fs.existsSync(csvFile)) {
  fs.writeFileSync(
    csvFile,
    'Fecha,Nombre negocio,Ciudad,Contacto,Tipo negocio,Productos,Comentarios,Estado\n'
  );
}

// MENÚ PRINCIPAL
function mainMenu(chatId) {
  bot.sendMessage(chatId, '👋 Bienvenido a *YaVoy*.\n¿Qué deseas hacer?', {
    parse_mode: 'Markdown',
    reply_markup: {
      keyboard: [
        ['🤝 Quiero ser aliado'],
        ['ℹ️ Conocer YaVoy'],
        ['🧑‍💼 Hablar con soporte']
      ],
      resize_keyboard: true
    }
  });
}

// LIMPIAR SESIÓN POR EXPIRACIÓN
function checkSession(chatId) {
  const user = users[chatId];
  if (!user) return false;

  if (Date.now() - user.lastActivity > SESSION_TIMEOUT) {
    delete users[chatId];
    bot.sendMessage(
      chatId,
      '⏳ *Tu sesión expiró por inactividad.*\nPor favor inicia nuevamente el registro.',
      { parse_mode: 'Markdown' }
    );
    mainMenu(chatId);
    return true;
  }
  return false;
}

// START
bot.onText(/\/start/, (msg) => {
  delete users[msg.chat.id];
  mainMenu(msg.chat.id);
});

bot.on('message', (msg) => {
  const chatId = msg.chat.id;
  const text = msg.text;
  if (!text || text.startsWith('/')) return;

  if (checkSession(chatId)) return;

  const username = msg.from.username ? `@${msg.from.username}` : '—';
  const firstName = msg.from.first_name || '—';

  // MENÚ
  if (text === '🤝 Quiero ser aliado') {
    users[chatId] = { step: 1, lastActivity: Date.now() };
    return bot.sendMessage(chatId, '🏪 ¿Cuál es el *nombre de tu negocio*?', { parse_mode: 'Markdown' });
  }

  if (text === 'ℹ️ Conocer YaVoy') {
    return bot.sendMessage(
      chatId,
      `🚀 *YaVoy* es una plataforma de delivery que conecta negocios con clientes finales.

📍 Iniciamos en *Villa de Cura* y expandimos progresivamente.`,
      { parse_mode: 'Markdown' }
    );
  }

  if (text === '🧑‍💼 Hablar con soporte') {
    users[chatId] = { step: 'soporte', lastActivity: Date.now() };
    return bot.sendMessage(
      chatId,
      '🧑‍💼 Un asesor humano te atenderá.\n\nEscribe:\n• Nombre\n• Número de contacto'
    );
  }

  const user = users[chatId];
  if (!user) return;

  user.lastActivity = Date.now();

  switch (user.step) {

    case 1:
      user.nombre = text;
      user.step = 2;
      return bot.sendMessage(chatId, '📍 ¿En qué ciudad estás?', {
        reply_markup: {
          keyboard: [
            ['📍 Villa de Cura'],
            ['San Juan de los Morros'],
            ['Cagua', 'Turmero'],
            ['Maracay']
          ],
          resize_keyboard: true
        }
      });

    case 2:
      user.ciudad = text;

      if (text !== '📍 Villa de Cura') {
        user.step = 90;
        return bot.sendMessage(
          chatId,
          `ℹ️ Aún no estamos operativos en *${text}*, pero estamos expandiéndonos.\n\n¿Deseas que te contactemos cuando lleguemos a tu ciudad?`,
          {
            parse_mode: 'Markdown',
            reply_markup: {
              keyboard: [['✅ Sí'], ['❌ No']],
              resize_keyboard: true
            }
          }
        );
      }

      user.step = 3;
      return bot.sendMessage(chatId, '🏷️ Tipo de negocio:', {
        reply_markup: {
          keyboard: [
            ['Panadería', 'Carnicería'],
            ['Farmacia', 'Comida rápida'],
            ['Otro']
          ],
          resize_keyboard: true
        }
      });

    case 3:
      if (text === 'Otro') {
        user.step = 31;
        return bot.sendMessage(
          chatId,
          '🏷️ *Seleccionaste "Otro".*\nIndícanos brevemente el tipo de negocio:',
          { parse_mode: 'Markdown' }
        );
      }

      user.tipo = text;
      user.step = 4;
      return bot.sendMessage(chatId, '📱 Déjanos tu contacto (WhatsApp o Telegram)');

    case 31:
      user.tipo = text;
      user.step = 4;
      return bot.sendMessage(chatId, '📱 Déjanos tu contacto (WhatsApp o Telegram)');

    case 4:
      user.contacto = text;
      user.step = 5;
      return bot.sendMessage(
        chatId,
        '🚚 ¿Qué tipo de productos necesitas transportar o despachar con YaVoy?'
      );

    case 5:
      user.productos = text;
      user.step = 6;
      return bot.sendMessage(chatId, '¿Deseas agregar un comentario?', {
        reply_markup: {
          keyboard: [['✍️ Agregar comentario'], ['⏭️ Omitir']],
          resize_keyboard: true
        }
      });

    case 6:
      if (text === '✍️ Agregar comentario') {
        user.step = 7;
        return bot.sendMessage(chatId, '✍️ Escribe tu comentario');
      } else {
        return guardar(user, 'Completo', chatId, firstName, username);
      }

    case 7:
      user.comentarios = text;
      return guardar(user, 'Completo', chatId, firstName, username);

    case 90:
      if (text === '✅ Sí') {
        user.step = 91;
        return bot.sendMessage(chatId, '🏪 Indícanos el *nombre de tu negocio*');
      } else {
        bot.sendMessage(chatId, 'Gracias por tu interés 🙌');
        delete users[chatId];
        return;
      }

    case 91:
      user.nombre = text;
      user.step = 92;
      return bot.sendMessage(chatId, '📱 Déjanos un número de contacto');

    case 92:
      user.contacto = text;

      bot.sendMessage(
        OWNER_ID,
        `🟡 *ALIADO – CIUDAD FUTURA*\n\n👤 ${firstName}\n🆔 ${chatId}\n🔗 ${username}\n🏪 ${user.nombre}\n📍 ${user.ciudad}\n📱 ${user.contacto}`,
        { parse_mode: 'Markdown' }
      );

      bot.sendMessage(chatId, '✅ Gracias. Te contactaremos cuando lleguemos a tu ciudad 🚀');
      delete users[chatId];
      return;

    case 'soporte':
      bot.sendMessage(chatId, '✅ Información enviada. Un asesor te contactará.');
      bot.sendMessage(
        OWNER_ID,
        `🧑‍💼 *SOPORTE*\n\n👤 ${firstName}\n🆔 ${chatId}\n🔗 ${username}\n📨 ${text}`,
        { parse_mode: 'Markdown' }
      );
      delete users[chatId];
      return;
  }
});

// GUARDAR CSV + NOTIFICAR
function guardar(user, estado, chatId, firstName, username) {
  const row = `"${new Date().toISOString()}","${user.nombre || ''}","${user.ciudad || ''}","${user.contacto || ''}","${user.tipo || ''}","${user.productos || ''}","${user.comentarios || ''}","${estado}"\n`;

  try {
    fs.appendFileSync(csvFile, row);

    bot.sendMessage(
      OWNER_ID,
      `🤝 *NUEVO ALIADO REGISTRADO*\n\n👤 ${firstName}\n🆔 ${chatId}\n🔗 ${username}\n🏪 ${user.nombre}\n📍 ${user.ciudad}\n🏷️ ${user.tipo}\n📱 ${user.contacto}\n📦 ${user.productos}\n💬 ${user.comentarios || '—'}`,
      { parse_mode: 'Markdown' }
    );

    bot.sendMessage(
      chatId,
      '✅ *Registro completado.*\nGracias por confiar en *YaVoy* 🚀\n\n📲 En breve, un asesor de nuestro equipo se comunicará contigo para continuar el proceso y activar tu alianza.',
      { parse_mode: 'Markdown' }
    );

  } catch {
    bot.sendMessage(chatId, '⚠️ Error al guardar los datos.');
  }

  delete users[chatId];
}







