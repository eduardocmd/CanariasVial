// Server Alertas Canarias Vial
import Bot from './bot_alertas/bot';
import apiService from './api/api_service';
import Database from './database/database';
import { seedDefaultAlertTypes } from './database/dbQueries';

async function bootstrap() {
    console.log('Iniciando Servidor CanariasVial...');
    await Database.connect();
    await seedDefaultAlertTypes();
    await Bot.start();
    apiService.start();
}

bootstrap().catch((error) => {
    console.error('Error fatal al iniciar el servidor:', error);
    process.exit(1);
});
