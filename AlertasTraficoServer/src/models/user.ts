import mongoose,  { Document, ObjectId } from 'mongoose';

//Interfaz para typescript [La interrogación le dice si es requerida o no]
export interface UserType {
	_id?: ObjectId // Agregamos el campo _id
    id_telegram?: number
    username?: string
    first_name: string
    last_name?: string
    type_user?: 'admin' | 'moder' | 'user'
	status_user?:  'pending'|'deny'| 'active' | 'banned'
	penalization?: Number
	date_creation?: Date
	date_request?: Date
	date_ban?: Date
	banned_until?: Date
	num_alertas?: Number,
	ranking?: Boolean,
	favorite_isle?: 'tnf' | 'lp' | 'lpgc' | 'hr' | 'gm' | 'lz' | 'fv'

    // ... otras propiedades
}
//Modelo Mongoose (base datos)
const userSchema: mongoose.Schema  = new mongoose.Schema(
	{
		id_telegram: {
			type: Number,
			required: false
		},
		username: {
			type: String,
			require: false
		},
		first_name: {
			type: String,
			require: false
		},
		last_name: {
			type: String,
			require: false
		},
		type_user: {
			type: String,
			enum: ['admin', 'moder', 'user'],
			default: 'user'
		},
		status_user: {
			type: String,
			enum: ['pending', 'deny', 'active', 'banned'],
			default: 'pending'
		},
		penalization: {
			type: Number,
			default: 0
		},
		date_creation: {
			type: Date,
			default: Date.now
		},
		date_request: {
			type: Date,
			default: Date.now
		},
		date_ban: {
			type: Date
		},
		banned_until: {
			type: Date
		},
		num_alertas: {
			type: Number,
			default: 0
		},
		ranking: {
			type: Boolean,
			default: true
		},
		favorite_isle: {
			type: String,
			enum: ['tnf', 'lp', 'lpgc', 'hr', 'gm','lz','fv'], 
		}
		
	}
);



const UserModel = mongoose.model<UserType>('User', userSchema);

export default UserModel;