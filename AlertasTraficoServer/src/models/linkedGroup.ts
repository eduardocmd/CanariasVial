import mongoose, { ObjectId } from 'mongoose';

export type TelegramEnv = 'prod' | 'test';

export interface LinkedGroupType {
    _id?: ObjectId | string;
    nombre: string;
    isla_id: string;
    telegram_env: TelegramEnv;
    id_grupo: string;
    id_topic?: string | null;
    id_canal: string;
    activo?: boolean;
}

const linkedGroupSchema = new mongoose.Schema(
    {
        nombre: {
            type: String,
            required: true,
            trim: true
        },
        isla_id: {
            type: String,
            required: true,
            lowercase: true,
            trim: true
        },
        telegram_env: {
            type: String,
            enum: ['prod', 'test'],
            default: 'prod'
        },
        id_grupo: {
            type: String,
            required: true,
            trim: true
        },
        id_topic: {
            type: String,
            default: null,
            trim: true
        },
        id_canal: {
            type: String,
            required: true,
            trim: true
        },
        activo: {
            type: Boolean,
            default: true
        }
    },
    { timestamps: true }
);

linkedGroupSchema.index({ telegram_env: 1, id_grupo: 1, id_topic: 1 });

const LinkedGroupModel = mongoose.model<LinkedGroupType>('LinkedGroup', linkedGroupSchema);

export default LinkedGroupModel;

