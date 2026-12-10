import express from 'express';
const rutas = express.Router();
import * as AlertasController from '../controllers/AlertasController';
import { ensureAuth, requireAdmin } from '../middlewares/autorization';

rutas.get('/', AlertasController.getAlertas);
rutas.get('/tipo/:tipo', [requireAdmin], AlertasController.getAlertsByType);
rutas.post('/refreshTime', [ensureAuth], AlertasController.refreshTime);
rutas.get('/alertSessionById/:id', [ensureAuth], AlertasController.alertSessionById);
rutas.post('/send', [ensureAuth], AlertasController.sendAlert);
rutas.post('/accept', [requireAdmin], AlertasController.aceptAlert);
rutas.post('/reject', [requireAdmin], AlertasController.rejectAlert);

export default rutas;
