import { Context, Telegraf, Markup } from 'telegraf';
import * as dbQueries from '../database/dbQueries';
import { UserType } from '../models/user';
import { Update } from 'telegraf/types';
import AlertSessionManager, { AlertSession } from './AlertSession';
import botInstance from './bot';
import AlertModel, { AlertaType } from '../models/alertas';
import { ObjectId } from 'mongoose';
import { ReportType } from '../models/reports';
import { TelegramEnv } from '../models/linkedGroup';

const ensureTelegramUser = async (from: any): Promise<UserType | null> => {
    if (!from?.id) return null;
    let usuario = await dbQueries.userFromIdTelegram(from.id);
    if (!usuario) {
        usuario = await dbQueries.createUser({
            id_telegram: from.id,
            first_name: from.first_name || 'Usuario',
            last_name: from.last_name,
            username: from.username
        });
    }
    return usuario;
};

const promptAlertTypeSelection = async (
    ctx: Context<any>,
    alertaTexto: string,
    env: TelegramEnv
) => {
    const chatId = ctx.chat?.id?.toString();
    if (!chatId) return;

    const threadId = ctx.message?.message_thread_id?.toString() || null;
    const linkedGroup = await dbQueries.findLinkedGroupByChat(env, chatId, threadId);
    if (!linkedGroup) return;

    const alertTypes = await dbQueries.getAlertTypes(true);
    if (!alertTypes.length) {
        await ctx.reply('⚠️ No hay tipos de alerta configurados en la base de datos.');
        return;
    }

    const sesionAlert: AlertSession = {
        userId: ctx.from.id,
        alerta: alertaTexto.trim(),
        isla: linkedGroup.isla_id,
        grupo: linkedGroup.id_grupo,
        linkedGroupId: linkedGroup._id?.toString(),
        telegramEnv: env
    };

    const sessionId = AlertSessionManager.startAlertSession(sesionAlert);

    const buttons = [];
    for (let i = 0; i < alertTypes.length; i += 2) {
        const row = alertTypes.slice(i, i + 2).map((t) =>
            Markup.button.callback(`${t.icono} ${t.nombre}`, `select_alert:${t.slug}:${sessionId}`)
        );
        buttons.push(row);
    }
    buttons.push([Markup.button.callback('❌ Cancelar', `cancel:${sessionId}`)]);

    const extra: any = {
        ...Markup.inlineKeyboard(buttons)
    };
    if (threadId) extra.message_thread_id = Number(threadId);

    await ctx.reply(
        `🪧 Alerta detectada para *${linkedGroup.nombre}*:\n"${alertaTexto.trim()}"\n\nSelecciona el tipo de alerta:`,
        { ...extra, parse_mode: 'Markdown' }
    );
};

export const handleAlertCommand = async (ctx: Context<any>, env: TelegramEnv) => {
    try {
        await ensureTelegramUser(ctx.from);
        if (ctx.chat?.type === 'private') {
            await ctx.reply('Para crear una alerta rápida, escribe `#alerta <mensaje>` o `/alerta <mensaje>` dentro de un grupo vinculado.');
            return;
        }

        const rawText: string = ctx.message?.text || '';
        const alertaTexto = rawText.replace(/^\/(alerta|crearalerta)(@\w+)?\s*/i, '').trim();
        if (!alertaTexto) {
            await ctx.reply('Uso: `/alerta Retención en la TF-5 dirección norte`', { parse_mode: 'Markdown' });
            return;
        }

        await promptAlertTypeSelection(ctx, alertaTexto, env);
    } catch (error) {
        console.error('Error en handleAlertCommand:', error);
    }
};

export const createAlertChat = async (ctx: Context<any>, env: TelegramEnv) => {
    try {
        const message = ctx.update?.message;
        if (!message?.text || !message.text.includes('#alerta')) return;

        const usuario = await ensureTelegramUser(message.from);
        if (!usuario) return;

        const alertaTexto = message.text.replace(/#alerta/gi, '').trim();
        if (!alertaTexto) return;

        await promptAlertTypeSelection(ctx, alertaTexto, env);
    } catch (error) {
        console.error('Error en createAlertChat:', error);
    }
};

export const selectedAlert = async (
    slug: string,
    idSession: string,
    ctx: Context,
    env: TelegramEnv
) => {
    try {
        const sessionAlert = AlertSessionManager.getSession(idSession);
        if (!sessionAlert) {
            await ctx.answerCbQuery('Sesión caducada');
            await ctx.editMessageText('❌ Error: esta alerta ha caducado. Vuelve a enviarla.');
            return;
        }

        const usuario = await dbQueries.userFromIdTelegram(sessionAlert.userId);
        if (!usuario?._id) return;

        const isAdminUser = await dbQueries.isAdmin(usuario._id);
        if (!isAdminUser) {
            const alertaActiva = await dbQueries.refreshTime(usuario._id);
            if (alertaActiva) {
                const resto = alertaActiva.getTime() - new Date().getTime() + 5 * 60 * 1000;
                await ctx.editMessageText(
                    `${usuario.first_name}, no puedes enviar alertas en menos de 5m. Tiempo restante: ${Math.floor(resto / (1000 * 60))}m y ${Math.floor(resto / 1000) % 60}s`,
                    {
                        ...Markup.inlineKeyboard([
                            [Markup.button.callback('🔄 Reintentar', `select_alert:${slug}:${idSession}`)]
                        ])
                    }
                );
                return;
            }
        }

        AlertSessionManager.endSession(idSession);
        const result = await sendAlert(usuario._id, slug, sessionAlert, env);

        await ctx.answerCbQuery('Alerta registrada');
        if (result === 'published') {
            await ctx.editMessageText(
                `✅ La alerta: <i>${sessionAlert.alerta}</i> ha sido publicada en el canal.`,
                { parse_mode: 'HTML' }
            );
        } else {
            await ctx.editMessageText(
                `⏳ La alerta: <i>${sessionAlert.alerta}</i> ha sido enviada a los administradores para su aprobación.`,
                { parse_mode: 'HTML' }
            );
        }
    } catch (error) {
        console.error('Error en selectedAlert:', error);
    }
};

export const publishAlertToChannel = async (alerta: AlertaType, fallbackEnv: TelegramEnv = 'prod') => {
    const alertType = await dbQueries.getAlertTypeBySlug(alerta.tipo_alerta);
    const icono = alertType?.icono || '🟤';

    let linkedGroup = alerta.linked_group_id
        ? await dbQueries.findLinkedGroupById(alerta.linked_group_id.toString())
        : null;

    if (!linkedGroup) {
        linkedGroup = await dbQueries.findLinkedGroupByIsla(alerta.isla, fallbackEnv);
    }

    if (!linkedGroup) {
        throw new Error(`No se encontró un grupo vinculado activo para la isla "${alerta.isla}".`);
    }

    const targetBot = botInstance.getBot(linkedGroup.telegram_env);
    if (!targetBot) {
        throw new Error(`No hay bot activo para el entorno "${linkedGroup.telegram_env}".`);
    }

    await targetBot.telegram.sendMessage(linkedGroup.id_canal, `${icono} ${alerta.alerta}`);
    return linkedGroup;
};

export const approveAlertAction = async (alertId: string, ctx: Context, env: TelegramEnv) => {
    try {
        const adminTelegramId = ctx.from?.id;
        if (!adminTelegramId || !(await dbQueries.isAdminByTelegramId(adminTelegramId))) {
            await ctx.answerCbQuery('Solo los administradores pueden aprobar alertas.', { show_alert: true });
            return;
        }

        const existing = await dbQueries.getAlertById(alertId);
        if (!existing) {
            await ctx.answerCbQuery('Alerta no encontrada');
            return;
        }
        if (existing.estado_alerta === 'activa') {
            await ctx.answerCbQuery('Esta alerta ya fue aprobada');
            await ctx.editMessageText(`✅ Alerta ya aprobada anteriormente:\n${existing.alerta}`);
            return;
        }

        const alerta = await dbQueries.acceptAlert(alertId);
        if (!alerta) return;

        await publishAlertToChannel(alerta, env);

        await ctx.answerCbQuery('Alerta aprobada y publicada');
        await ctx.editMessageText(
            `✅ Alerta APROBADA por ${ctx.from?.first_name || 'Admin'}:\n\n${alerta.alerta}`
        );

        const author = await dbQueries.userFromId(alerta.id_usuario.toString());
        const bot = botInstance.getBot(env);
        if (author?.id_telegram && bot) {
            await bot.telegram
                .sendMessage(author.id_telegram, `✅ Tu alerta ha sido aprobada y publicada:\n"${alerta.alerta}"`)
                .catch(() => {});
        }
    } catch (error) {
        console.error('Error en approveAlertAction:', error);
        await ctx.answerCbQuery('Error al aprobar la alerta');
    }
};

export const rejectAlertAction = async (alertId: string, ctx: Context, env: TelegramEnv) => {
    try {
        const adminTelegramId = ctx.from?.id;
        if (!adminTelegramId || !(await dbQueries.isAdminByTelegramId(adminTelegramId))) {
            await ctx.answerCbQuery('Solo los administradores pueden rechazar alertas.', { show_alert: true });
            return;
        }

        const alerta = await dbQueries.rejectAlert(alertId);
        if (!alerta) {
            await ctx.answerCbQuery('Alerta no encontrada');
            return;
        }

        await ctx.answerCbQuery('Alerta rechazada');
        await ctx.editMessageText(
            `❌ Alerta RECHAZADA por ${ctx.from?.first_name || 'Admin'}:\n\n${alerta.alerta}`
        );

        const author = await dbQueries.userFromId(alerta.id_usuario.toString());
        const bot = botInstance.getBot(env);
        if (author?.id_telegram && bot) {
            await bot.telegram
                .sendMessage(author.id_telegram, `❌ Tu alerta ha sido rechazada por un administrador:\n"${alerta.alerta}"`)
                .catch(() => {});
        }
    } catch (error) {
        console.error('Error en rejectAlertAction:', error);
    }
};

export const linkGroupCommand = async (ctx: Context<any>, env: TelegramEnv) => {
    try {
        const fromId = ctx.from?.id;
        if (!fromId || !(await dbQueries.isAdminByTelegramId(fromId))) {
            await ctx.reply('❌ Solo los administradores pueden vincular grupos.');
            return;
        }

        if (!ctx.chat || ctx.chat.type === 'private') {
            await ctx.reply('Ejecuta este comando dentro del grupo (o topic) que quieres vincular.\nUso: `/vincular <isla_id> <id_canal> [nombre]`', { parse_mode: 'Markdown' });
            return;
        }

        const parts = (ctx.message?.text || '').trim().split(/\s+/);
        const islaId = parts[1];
        const idCanal = parts[2];
        const nombre = parts.slice(3).join(' ') || ('title' in ctx.chat ? ctx.chat.title : islaId);

        if (!islaId || !idCanal) {
            await ctx.reply('Uso: `/vincular <isla_id> <id_canal> [nombre]`\nEjemplo: `/vincular tnf -1001593070293 Tenerife`', { parse_mode: 'Markdown' });
            return;
        }

        const idGrupo = ctx.chat.id.toString();
        const idTopic = ctx.message?.message_thread_id?.toString() || null;

        const created = await dbQueries.createLinkedGroup({
            nombre,
            isla_id: islaId.toLowerCase(),
            telegram_env: env,
            id_grupo: idGrupo,
            id_topic: idTopic,
            id_canal: idCanal,
            activo: true
        });

        await ctx.reply(
            `✅ Grupo vinculado creado:\n• Nombre: ${created.nombre}\n• Isla: ${created.isla_id}\n• Entorno: ${created.telegram_env}\n• Grupo: ${created.id_grupo}${created.id_topic ? `\n• Topic: ${created.id_topic}` : ''}\n• Canal: ${created.id_canal}`
        );
    } catch (error) {
        console.error('Error en linkGroupCommand:', error);
        await ctx.reply('❌ Error al vincular el grupo.');
    }
};

export const reportUser = async (ctx: Context<any>, bot: Telegraf<Context>) => {
    if (!ctx.update.message.reply_to_message) return ctx.deleteMessage();
    try {
        const usuario = await ensureTelegramUser(ctx.update.message.from);
        if (!usuario?._id) return;

        const reportedUsuario = await ensureTelegramUser(ctx.update.message.reply_to_message.from);
        if (!reportedUsuario?._id) return;

        const reportID = Date.now().toString();
        const newReport: ReportType = {
            report_id: reportID,
            user_reported: reportedUsuario._id,
            message_id: ctx.update.message.reply_to_message.message_id,
            type: 'message',
            reports: 0,
            date_creation: new Date(),
            report_by: [usuario._id],
            reason: ctx.update.message.reply_to_message.text
        };
        await dbQueries.createReport(newReport);
        const mensaje = `Se va a reportar al usuario ${ctx.update.message.reply_to_message?.from.first_name} por el siguiente motivo: ${ctx.update.message.reply_to_message.text} \nNº: ${reportID}`;
        await ctx.reply(mensaje, {
            ...Markup.inlineKeyboard([
                [Markup.button.callback('Reportar 🪧', `report_${reportID}`)],
                [Markup.button.callback('❌ Cancelar', `cancel_${reportID}`)]
            ])
        });
    } catch (error) {
        console.log(error);
    }
};

export const selectIsle = async (ctx: Context, env: TelegramEnv = 'prod') => {
    try {
        const groups = await dbQueries.getLinkedGroups(true, env);
        const uniqueIslands = new Map<string, string>();
        for (const g of groups) {
            if (!uniqueIslands.has(g.isla_id)) {
                uniqueIslands.set(g.isla_id, g.nombre);
            }
        }

        const buttons = Array.from(uniqueIslands.entries()).map(([islaId, nombre]) =>
            Markup.button.callback(nombre, `select_isla:${islaId}`)
        );

        if (!buttons.length) {
            await ctx.reply('No hay islas/grupos vinculados configurados todavía.');
            return;
        }

        await ctx.reply(
            `Hola ${ctx.message?.from.first_name || ''}, selecciona tu isla:`,
            { ...Markup.inlineKeyboard([buttons]) }
        );
    } catch (error) {
        console.log(error);
    }
};

export const userInDb = async (ctx: Context<Update>) => {
    const idTelegram = ctx.message?.from.id;
    if (!idTelegram) return;
    const exists = await dbQueries.TelegramUserInDb(idTelegram);
    if (!exists) {
        const datosUsuario: UserType = {
            id_telegram: idTelegram,
            first_name: ctx.message?.from.first_name || 'Usuario',
            last_name: ctx.message?.from.last_name
        };
        await dbQueries.createUser(datosUsuario);
    }
};

const sendAlert = async (
    idUsuario: ObjectId | string,
    tipo: string,
    sesionAlert: AlertSession,
    env: TelegramEnv
): Promise<'published' | 'pending'> => {
    const nuevaAlerta = new AlertModel({
        alerta: sesionAlert.alerta,
        isla: sesionAlert.isla,
        linked_group_id: sesionAlert.linkedGroupId,
        id_usuario: idUsuario,
        tipo_alerta: tipo,
        estado_alerta: 'pending'
    });
    const alertaGuardada = await nuevaAlerta.save();

    const userAdmin = await dbQueries.isAdmin(alertaGuardada.id_usuario);
    const bot = botInstance.getBot(env);

    if (!userAdmin) {
        if (bot) {
            await bot.telegram
                .sendMessage(sesionAlert.userId, 'Tu alerta ha sido enviada, a la espera de que un admin la acepte.')
                .catch(() => {});

            const admins = await dbQueries.getAdmins();
            if (admins && admins.length > 0) {
                const author = await dbQueries.userFromId(idUsuario.toString());
                const authorName = author?.first_name || String(idUsuario);
                const alertType = await dbQueries.getAlertTypeBySlug(tipo);
                const icono = alertType?.icono || '🟤';

                for (const admin of admins) {
                    if (!admin.id_telegram) continue;
                    await bot.telegram
                        .sendMessage(
                            admin.id_telegram,
                            `📩 Nueva alerta pendiente (${alertaGuardada.isla.toUpperCase()})\n` +
                            `👤 Usuario: ${authorName}\n` +
                            `🏷️ Tipo: ${icono} ${tipo}\n\n` +
                            `📝 ${alertaGuardada.alerta}`,
                            {
                                ...Markup.inlineKeyboard([
                                    [
                                        Markup.button.callback('✅ Aprobar', `approve_alert:${alertaGuardada._id}`),
                                        Markup.button.callback('❌ Rechazar', `reject_alert:${alertaGuardada._id}`)
                                    ]
                                ])
                            }
                        )
                        .catch((err) => console.error('Error notificando al admin:', err));
                }
            }
        }
        return 'pending';
    } else {
        const alerta = await dbQueries.acceptAlert(alertaGuardada._id.toString());
        if (alerta) {
            await publishAlertToChannel(alerta, env);
        }
        return 'published';
    }
};

export const getChatId = async (ctx: Context<any>) => {
    try {
        const chat = ctx.chat;
        if (!chat) return;

        const userId = ctx.from?.id;
        const messageId = ctx.message?.message_id;
        const threadId = ctx.message && 'message_thread_id' in ctx.message ? ctx.message.message_thread_id : undefined;

        const extra: any = {
            parse_mode: 'HTML',
            ...(messageId ? { reply_to_message_id: messageId } : {}),
            ...(threadId ? { message_thread_id: threadId } : {})
        };

        const escapeHtml = (str: string) =>
            str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

        if (chat.type === 'private') {
            await ctx.reply(
                `👤 <b>Chat Individual</b>\n` +
                `🆔 <b>Tu Chat ID:</b> <code>${userId}</code>`,
                extra
            );
        } else {
            const chatTitle = 'title' in chat ? escapeHtml(chat.title || 'Grupo') : 'Grupo';
            let response =
                `👥 <b>${chat.type === 'channel' ? 'Canal' : 'Grupo'}</b>\n` +
                `📌 <b>Nombre:</b> ${chatTitle}\n` +
                `🆔 <b>ID del Grupo:</b> <code>${chat.id}</code>\n` +
                `👤 <b>Tu Chat ID:</b> <code>${userId}</code>`;

            if (threadId) {
                response += `\n🧵 <b>ID del Tema (Topic):</b> <code>${threadId}</code>`;
            }

            await ctx.reply(response, extra);
        }
    } catch (error) {
        console.error('Error al obtener el chat ID:', error);
    }
};
