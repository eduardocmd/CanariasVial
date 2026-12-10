import express, { Request, Response, NextFunction } from 'express';
import bp from 'body-parser';
import cors from 'cors';
import usuario_routes from './routes/usuario';
import alerta_routes from './routes/alerta_routes';
import islas_routes from './routes/islas_routes';
import config_routes from './routes/config_routes';




class ApiService {

	public app !: express.Application
	private intentos :number = 0
	private maxIntentos: number = 5; // Número máximo de intentos permitidos
	private port = process.env.PORT || 3000;
	constructor() {

		this.app = express()
		this.app.use(cors({ origin: '*' }));
		this.app.use(bp.json());
		this.app.use(bp.urlencoded({ extended: true }));
		this.app.use("/user", usuario_routes)
		this.app.use("/alertas", alerta_routes)
		this.app.use("/islas", islas_routes)
		this.app.use("/config", config_routes)
	

	}

	public start() {

		try {
			this.app.listen(this.port, () => {
				console.log('Servidor levantado correctamente en  http://127.0.0.1:' + this.port);
			});
		} catch (error) {
			console.error('Error con express (API):', error);
			console.error('Se han superado los intentos de conexión. El programa se detendrá.');
			process.exit(1); // Forzar la terminación del programa
			
		}


	}
}

// Singleton pattern
const apiService = new ApiService();
export default apiService;

