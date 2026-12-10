import mongoose, { Document, ObjectId } from 'mongoose';
//Interfaz para typescript [La interrogación le dice si es requerida o no]
export interface AlertaType {

    _id?: ObjectId // Agregamos el campo _id
    alerta: string,
    isla: string,
    linked_group_id?: ObjectId | string,
    id_usuario: ObjectId,
    tipo_alerta: string,
    estado_alerta: 'pending' | 'activa' | 'denegada' | 'eliminada',
    latitud?: number,
    longitud?: number,
    date_creation: Date

}
const alertasSchema: mongoose.Schema = new mongoose.Schema(
    {
        alerta: {
            type: String,
            required: true
        },
        isla: {
            type: String,
            required: true
        },
        linked_group_id: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'LinkedGroup',
            required: false
        },
        id_usuario: {
            type: mongoose.Schema.Types.ObjectId, // Cambio a ObjectId
            ref: 'User', // Referencia al modelo de usuario
            required: true
        },
        tipo_alerta: {
            type: String
        },
        estado_alerta: {
            type: String,
            enum: ['pending', 'activa', 'denegada', 'eliminada'],
            default: 'pending'
        },
        latitud: {
            type: Number
        },
        longitud: {
            type: Number
        },
        date_creation: {
            type: Date,
            default: Date.now
        }
    }
)


const AlertModel = mongoose.model<AlertaType>('Alert', alertasSchema);

export default AlertModel;