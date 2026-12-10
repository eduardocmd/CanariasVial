import mongoose, { Document, ObjectId } from 'mongoose';
import { UserType } from './user';
//Interfaz para typescript [La interrogación le dice si es requerida o no]
export interface ReportType {

    _id?: ObjectId // Agregamos el campo _id
    report_id: string,
    reason: string,
    reports: number, 
    user_reported: ObjectId | UserType,
    report_by: ObjectId[],
    type: 'alert' | 'message',
    message_id?: string,
    alert_id?: ObjectId
    date_creation: Date

}
const reportSchema: mongoose.Schema = new mongoose.Schema(
    {
        report_id: {
            type: String,
            require: true
        },
        reason: {
            type: String,
            require: true
        },
        reports: {
            type: Number,
            require: true,
            default: 1
        },
        user_reported: {
            type: mongoose.Schema.Types.ObjectId, // Cambio a ObjectId
            ref: 'User', // Referencia al modelo de usuario
            required: true
        },
        report_by: {
            type: mongoose.Schema.Types.ObjectId, // Cambio a ObjectId
            ref: 'User', // Referencia al modelo de usuario
            required: true
        },

            
        type: {
            type: String,
            enum: [ 'alert', 'message'],
            required: true
        },
        message_id: {
            type: String,
            required: false
        },
        alert_id: {
            type: mongoose.Schema.Types.ObjectId, // Cambio a ObjectId
            ref: 'Alert', // Referencia al modelo de usuario
            required: false
        },        
        date_creation: {
            type: Date,
            default: Date.now
        }
    }
)


const ReportModel = mongoose.model<ReportType>('Report', reportSchema);

export default ReportModel;