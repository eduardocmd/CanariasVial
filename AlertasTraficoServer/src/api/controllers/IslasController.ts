import * as dbQueries from '../../database/dbQueries'
import botInstance from "../../bot_alertas/bot"
import { Request, Response } from 'express'

export const saveFavoriteIsle = async (req : Request, res: Response) => {

	try {
		const idIsla = req.body.idIsla

		if (!idIsla) {
			return res.status(400).send("Datos de usuario no proporcionados.")
		}

		const find = await dbQueries.updateFavIsle(req.body.idUsuario, req.body.idIsla)


		if (find) {
			return res.status(201).send("Usuario creado correctamente.")
		} else {
			return res.status(500).send("Error al crear usuario en la base de datos.")
		}
	}
	catch (error) {
		console.error("Error al procesar la solicitud:", error)
		res.status(500).send("Error interno del servidor.")
	}

}