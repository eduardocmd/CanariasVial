import mongoose from 'mongoose';

class Database {
    private mongoDbUri: string | undefined = process.env.mongoDbUri;
    private isConnected: boolean = false;
    private intentos: number = 0;
    private maxIntentos: number = 5; // Número máximo de intentos permitidos
    private databaseName: string | undefined = process.env.database;

    constructor() {
        if (!this.mongoDbUri) {
            throw new Error("No hay una URI válida para conexión con la base de datos MongoDb");
        }
        if (!this.databaseName) {
            throw new Error("No se ha especificado el nombre de la base de datos en las variables de entorno.");
        }
    }

    public async connect() {
        if (!this.isConnected) {
            try {
                console.log("Intentando conectar a la base de datos: " + this.databaseName);
                mongoose.set('strictQuery', false);
                
                // Intentar conectar a la base de datos
                await mongoose.connect(this.mongoDbUri!, {
                    dbName: this.databaseName, // Especificar el nombre de la base de datos
                });

                this.isConnected = true;
                console.log(`Conexión exitosa a la base de datos "${this.databaseName}".`);
            } catch (error) {
                console.error('Error al conectar a la base de datos:', error);
                
                // Intentar reconectar hasta el número máximo de intentos
                if (this.intentos < this.maxIntentos) {
                    this.intentos++;
                    console.log(`Intento ${this.intentos} de ${this.maxIntentos}. Reintentando en 5 segundos...`);
                    await this.delay(5000); // Esperar 5 segundos antes de reintentar
                    await this.connect(); // Reintentar la conexión
                } else {
                    console.error('Se han superado los intentos de conexión. El programa se detendrá.');
                    process.exit(1); // Forzar la terminación del programa
                }
            }
        }
    }

    // Función para crear una pausa (delay)
    private delay(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

const database = new Database();
export default database;
