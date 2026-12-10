import express from "express";
const rutas = express.Router();


import * as UsuarioController from '../controllers/UsuarioController'
import { ensureAuth } from "../middlewares/autorization";
rutas.post("/tluserindb",[ensureAuth], UsuarioController.telegramUserInDB)
rutas.post("/createuser",[ensureAuth], UsuarioController.createUser)
rutas.post("/getuserfromtelegramid",[ensureAuth], UsuarioController.getUserFromTelegramId)
rutas.post("/userinchannel",[ensureAuth], UsuarioController.userInChannel)



export default rutas;