import * as dbQueries from '../../database/dbQueries';
import botInstance from '../../bot_alertas/bot';
import { Request, Response } from 'express';
import { UserType } from '../../models/user';

export const telegramUserInDB = async (req: Request, res: Response) => {

	//Comprobar Usuario en la base de datos, a traves del Id de telegram
	try {



		if (!req.body.id_telegram) {
			return res.status(400).send("Datos de usuario no proporcionados.")
		}

		const userInDb = await dbQueries.TelegramUserInDb(req.body.id_telegram)

		const status = userInDb ? 200 : 404

		res.status(status).send(userInDb)



	} catch (error) {
		res.status(500).send("Error al comprobar el usuario en la base de datos")
	}

}
export const userInChannel = async (req: Request, res: Response) => {
	//Comprobar Usuario en la base de datos, a traves del Id de telegram
	try {


		if (!req.body.id_usuario && !req.body.isla) {
			return res.status(400).send("Datos de usuario no proporcionados.")
		}
		
		const linkedGroup = await dbQueries.findLinkedGroupByIsla(req.body.isla);

		if (!linkedGroup) return res.status(404).send("Error interno del servidor al encontrar el canal para enviar la alerta.");
		let userInChannel = false;

		const bot = botInstance.getBot(linkedGroup.telegram_env);
		if (!bot) return res.status(500).send("Bot no disponible para este entorno.");

		await bot.telegram.getChatMember(linkedGroup.id_canal, req.body.id_usuario).then((data) => {
			if (['member', 'administrator', 'creator'].includes(data.status)) {
				userInChannel = true; // Está unido al canal
			} else {
				userInChannel = false; // No está en el canal
			}
			console.log(data)
		}).catch((error : any) => {
			console.log(error)
		})

		const status = userInChannel ? 200 : 404
		console.log(userInChannel)
		res.status(status).send(userInChannel)



	} catch (error) {
		res.status(500).send("Error al comprobar el usuario en la base de datos")
	}

}

export const getUserFromTelegramId = async (req: Request, res: Response) => {

	//Comprobar Usuario en la base de datos, a traves del Id de telegram
	try {


		if (!req.body.id_telegram) {
			return res.status(400).send("Datos de usuario no proporcionados.")
		}
		const userInDb = await dbQueries.userFromIdTelegram(req.body.id_telegram)

		const status = userInDb ? 200 : 404

		res.status(status).send(userInDb)



	} catch (error) {
		res.status(500).send("Error al comprobar el usuario en la base de datos")
	}

}

export const createUser = async (req: Request, res: Response) => {
	try {

		const user = req.body.user

		if (!user) {
			return res.status(400).send("Datos de usuario no proporcionados.")
		}

		const userInDb = await dbQueries.TelegramUserInDb(user.id)

		if (!userInDb) {
			let newUser: UserType = {
				id_telegram: user.id,
				first_name: user.first_name,
				last_name: user.last_name,
				username: user.username,
				//favorite_isle: data
			}
			const created = await dbQueries.createUser(newUser)


			if (created) {
				return res.status(201).send("Usuario creado correctamente.")
			} else {
				return res.status(500).send("Error al crear usuario en la base de datos.")
			}
		} else {
			return res.status(409).send("El usuario ya existe en la base de datos.")
		}
	} catch (error) {
		console.error("Error al procesar la solicitud:", error)
		res.status(500).send("Error interno del servidor.")
	}
}