import express from "express";
const rutas = express.Router();
import  * as IslasController from '../controllers/IslasController'
import { ensureAuth } from "../middlewares/autorization";
rutas.post("/saveFavoriteIsle",[ensureAuth], IslasController.saveFavoriteIsle)




export default rutas;