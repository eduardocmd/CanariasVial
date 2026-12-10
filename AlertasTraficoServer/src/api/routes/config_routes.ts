import express from 'express';
import * as ConfigController from '../controllers/ConfigController';
import { requireAdmin } from '../middlewares/autorization';

const rutas = express.Router();

// Lectura pública (para web / widgets)
rutas.get('/linked-groups', ConfigController.getLinkedGroups);
rutas.get('/alert-types', ConfigController.getAlertTypes);

// Gestión solo admin
rutas.post('/linked-groups', [requireAdmin], ConfigController.createLinkedGroup);
rutas.put('/linked-groups/:id', [requireAdmin], ConfigController.updateLinkedGroup);
rutas.delete('/linked-groups/:id', [requireAdmin], ConfigController.deleteLinkedGroup);

rutas.post('/alert-types', [requireAdmin], ConfigController.createAlertType);
rutas.put('/alert-types/:id', [requireAdmin], ConfigController.updateAlertType);
rutas.delete('/alert-types/:id', [requireAdmin], ConfigController.deleteAlertType);

export default rutas;

