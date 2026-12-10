import mongoose, { ObjectId } from 'mongoose';

export interface AlertTypeDoc {
    _id?: ObjectId | string;
    slug: string;
    nombre: string;
    icono: string;
    color?: string;
    activo?: boolean;
}

const alertTypeSchema = new mongoose.Schema(
    {
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        nombre: {
            type: String,
            required: true,
            trim: true
        },
        icono: {
            type: String,
            required: true,
            trim: true
        },
        color: {
            type: String,
            default: '#592d00',
            trim: true
        },
        activo: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

const AlertTypeModel = mongoose.model<AlertTypeDoc>('AlertType', alertTypeSchema);

export default AlertTypeModel;

