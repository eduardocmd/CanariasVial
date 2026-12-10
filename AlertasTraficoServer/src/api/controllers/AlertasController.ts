import * as dbQueries from '../../database/dbQueries';
import botInstance from '../../bot_alertas/bot';
import { Request, Response } from 'express';
import AlertModel from '../../models/alertas';
import AlertSessionManager from '../../bot_alertas/AlertSession';
import { publishAlertToChannel } from '../../bot_alertas/alertsHandlers';
import { Markup } from 'telegraf';

export const alertSessionById = async (req: Request, res: Response) => {
	try {
		const sessionAlert = AlertSessionManager.getSession(req.params.id);
		res.status(200).send(sessionAlert);
	} catch (error) {
		res.status(500).send('Error al comprobar la sesión de alerta');
	}
};

export const getAlertas = async (req: Request, res: Response) => {
	try {
		const { isla } = req.query;
		const listaAlertas =
			typeof isla === 'string'
				? await dbQueries.getAlertasPorIsla(isla)
				: await dbQueries.getAlertas();

		res.status(200).send(listaAlertas);
	} catch (error) {
		console.error('Error al obtener alertas:', error);
		res.status(500).send('Error al obtener alertas desde la base de datos');
	}
};

export const aceptAlert = async (req: Request, res: Response) => {
	try {
		const alerta = await dbQueries.acceptAlert(req.body.id_alerta);
		if (!alerta) return res.status(404).send('Alerta no encontrada.');

		await publishAlertToChannel(alerta);

		const author = await dbQueries.userFromId(alerta.id_usuario.toString());
		const bot = botInstance.getBot();
		if (author?.id_telegram && bot) {
			await bot.telegram
				.sendMessage(author.id_telegram, `✅ Tu alerta ha sido aprobada y publicada:\n"${alerta.alerta}"`)
				.catch(() => {});
		}

		res.status(200).send('Alerta aceptada correctamente.');
	} catch (error: any) {
		console.error('Error al aceptar alerta:', error);
		res.status(500).send(error?.message || 'Error interno al aceptar la alerta.');
	}
};

export const rejectAlert = async (req: Request, res: Response) => {
	try {
		const alerta = await dbQueries.rejectAlert(req.body.id_alerta);
		if (!alerta) return res.status(404).send('Alerta no encontrada.');

		const author = await dbQueries.userFromId(alerta.id_usuario.toString());
		const bot = botInstance.getBot();
		if (author?.id_telegram && bot) {
			await bot.telegram
				.sendMessage(author.id_telegram, `❌ Tu alerta ha sido rechazada por un administrador:\n"${alerta.alerta}"`)
				.catch(() => {});
		}

		res.status(200).send('Alerta rechazada correctamente.');
	} catch (error) {
		console.error('Error al rechazar alerta:', error);
		res.status(500).send('Error interno al rechazar la alerta.');
	}
};

export const getAlertsByType = async (req: Request, res: Response) => {
	try {
		const tipo = req.params.tipo;
		const alertas = await dbQueries.getAlertByType(tipo);
		res.status(200).send(alertas);
	} catch (error) {
		res.status(500).send('Error al obtener alertas por estado');
	}
};

export const refreshTime = async (req: Request, res: Response) => {
	try {
		const tiempoRestante = await dbQueries.refreshTime(req.body.id_usuario);
		return res.status(200).send(tiempoRestante);
	} catch (error) {
		console.log(error);
		return res.status(500).send('Error al obtener si una alerta está activa');
	}
};

export const sendAlert = async (req: Request, res: Response) => {
	try {
		const { alerta, isla, id_usuario, tipo_alerta, latitud, longitud, linked_group_id } = req.body.alerta;

		const isAdminUser = await dbQueries.isAdmin(id_usuario);
		if (!isAdminUser) {
			const alertaActiva = await dbQueries.refreshTime(id_usuario);
			if (alertaActiva) {
				return res.status(400).send('Ya has publicado una alerta hace menos de 5m');
			}
		}

		const linkedGroup = linked_group_id
			? await dbQueries.findLinkedGroupById(linked_group_id)
			: await dbQueries.findLinkedGroupByIsla(isla);

		if (!linkedGroup) {
			return res.status(404).send('No se encontró un grupo vinculado activo para esta isla.');
		}

		const nuevaAlerta = new AlertModel({
			alerta,
			isla: linkedGroup.isla_id,
			linked_group_id: linkedGroup._id,
			id_usuario,
			tipo_alerta,
			estado_alerta: isAdminUser ? 'activa' : 'pending',
			latitud,
			longitud
		});

		const alertaGuardada = await nuevaAlerta.save();

		if (isAdminUser) {
			await publishAlertToChannel(alertaGuardada, linkedGroup.telegram_env);
		} else {
			const bot = botInstance.getBot(linkedGroup.telegram_env);
			const admins = await dbQueries.getAdmins();
			if (bot && admins && admins.length > 0) {
				const alertType = await dbQueries.getAlertTypeBySlug(tipo_alerta);
				const icono = alertType?.icono || '🟤';
				for (const admin of admins) {
					if (!admin.id_telegram) continue;
					await bot.telegram
						.sendMessage(
							admin.id_telegram,
							`📩 Nueva alerta pendiente (${linkedGroup.nombre})\n🏷️ Tipo: ${icono} ${tipo_alerta}\n\n📝 ${alertaGuardada.alerta}`,
							{
								...Markup.inlineKeyboard([
									[
										Markup.button.callback('✅ Aprobar', `approve_alert:${alertaGuardada._id}`),
										Markup.button.callback('❌ Rechazar', `reject_alert:${alertaGuardada._id}`)
									]
								])
							}
						)
						.catch(() => {});
				}
			}
		}

		return res.status(200).send(alertaGuardada);
	} catch (error) {
		console.error('Error en sendAlert:', error);
		return res.status(500).send('Error interno al enviar la alerta.');
	}
};
