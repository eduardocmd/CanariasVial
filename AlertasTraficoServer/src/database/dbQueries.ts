import AlertModel, { AlertaType } from '../models/alertas';
import ReportModel, { ReportType } from '../models/reports';
import UserModel, { UserType } from '../models/user'; // Importa tus modelos
import LinkedGroupModel, { LinkedGroupType, TelegramEnv } from '../models/linkedGroup';
import AlertTypeModel, { AlertTypeDoc } from '../models/alertType';
import mongoose, { ObjectId, Document } from 'mongoose';

export const getAdmins = async () => {

  try {
    const users: Array<UserType> = await UserModel.find({ type_user: 'admin' });
    return users
  } catch (error) {
    console.log(error);
  }
}


export const isAdmin = async (idUser: ObjectId | string): Promise<boolean> => {
  try {
    const user = await UserModel.findById(idUser);
    return user?.type_user === 'admin';
  } catch (error) {
    console.log(error);
    return false;
  }
}

export const isAdminByTelegramId = async (idTelegram: number): Promise<boolean> => {
  try {
    const user = await UserModel.findOne({ id_telegram: idTelegram });
    return user?.type_user === 'admin';
  } catch (error) {
    console.log(error);
    return false;
  }
}

export const getAlertas = async (): Promise<AlertaType[] | null> => {
  try {
    // Calculamos la fecha de hace 24 horas
    const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000)

    // Buscamos alertas activas cuya fecha de creación sea mayor o igual a hace24h
    const alertas = await AlertModel
      .find({
        estado_alerta: 'activa',
        date_creation: { $gte: hace24h }
      })
      .sort({ date_creation: -1 })
      .exec()

    return alertas
  } catch (error) {
    console.error('Error al obtener alertas de las últimas 24 h:', error)
    return null
  }
}

export const getAlertasPorIsla = async (isla: string): Promise<AlertaType[] | null> => {
  try {
    // Calculamos la fecha de hace 24 horas
    const hace24h = new Date(Date.now() - 24 * 60 * 60 * 1000)

    // Buscamos alertas activas cuya fecha de creación sea mayor o igual a hace24h
    const alertas = await AlertModel
      .find({
        estado_alerta: 'activa',
        date_creation: { $gte: hace24h },
        isla: isla
      })
      .sort({ date_creation: -1 })
      .exec()

    return alertas
  } catch (error) {
    console.error('Error al obtener alertas de las últimas 24 h:', error)
    return null
  }
}

export const refreshTime = async (idUser: ObjectId): Promise<Date | undefined> => {
  try {
    const alertaActiva = await AlertModel.findOne({ id_usuario: idUser }).sort({ date_creation: -1 });
    if (alertaActiva) {

      const fechaHace5Minutos = new Date(new Date().getTime() - 5 * 60000); // 5 minutos en milisegundos
      return alertaActiva.date_creation < fechaHace5Minutos ? undefined : alertaActiva.date_creation

    }
    return undefined
  } catch (error) {

    console.log(error)
    throw error;

  }

}

export const getAlertByType = async (type: string) => {

  try {
    const alerts: Array<AlertaType> = await AlertModel.find({ estado_alerta: type });
    return alerts
  } catch (error) {
    console.log(error);
  }
}
export const acceptAlert = async (id_alerta: string) => {
  try {
    const modificar = await AlertModel.findByIdAndUpdate(
      id_alerta,
      { estado_alerta: 'activa' },
      { new: true }
    );
    return modificar;
  } catch (error) {
    console.log(error);
    return null;
  }
}

export const rejectAlert = async (id_alerta: string) => {
  try {
    const modificar = await AlertModel.findByIdAndUpdate(
      id_alerta,
      { estado_alerta: 'denegada' },
      { new: true }
    );
    return modificar;
  } catch (error) {
    console.log(error);
    return null;
  }
}

export const getAlertById = async (id_alerta: string) => {
  try {
    return await AlertModel.findById(id_alerta);
  } catch (error) {
    console.log(error);
    return null;
  }
}

// --- LinkedGroup queries ---

export const getLinkedGroups = async (onlyActive = false, env?: TelegramEnv): Promise<LinkedGroupType[]> => {
  const filter: any = {};
  if (onlyActive) filter.activo = true;
  if (env) filter.telegram_env = env;
  return await LinkedGroupModel.find(filter).sort({ createdAt: -1 });
}

export const findLinkedGroupByChat = async (
  env: TelegramEnv,
  idGrupo: string,
  idTopic?: string | null
): Promise<LinkedGroupType | null> => {
  if (idTopic) {
    const exact = await LinkedGroupModel.findOne({
      telegram_env: env,
      id_grupo: idGrupo,
      id_topic: idTopic,
      activo: true
    });
    if (exact) return exact;
  }
  return await LinkedGroupModel.findOne({
    telegram_env: env,
    id_grupo: idGrupo,
    $or: [{ id_topic: null }, { id_topic: '' }, { id_topic: { $exists: false } }],
    activo: true
  });
}

export const findLinkedGroupById = async (id: string): Promise<LinkedGroupType | null> => {
  try {
    return await LinkedGroupModel.findById(id);
  } catch {
    return null;
  }
}

export const findLinkedGroupByIsla = async (islaId: string, env?: TelegramEnv): Promise<LinkedGroupType | null> => {
  const filter: any = { isla_id: islaId.toLowerCase(), activo: true };
  if (env) filter.telegram_env = env;
  return await LinkedGroupModel.findOne(filter);
}

export const createLinkedGroup = async (data: LinkedGroupType): Promise<LinkedGroupType> => {
  const doc = new LinkedGroupModel({
    ...data,
    id_topic: data.id_topic ? String(data.id_topic).trim() : null
  });
  return await doc.save();
}

export const updateLinkedGroup = async (id: string, data: Partial<LinkedGroupType>): Promise<LinkedGroupType | null> => {
  const updateData: any = { ...data };
  if ('id_topic' in updateData) {
    updateData.id_topic = updateData.id_topic ? String(updateData.id_topic).trim() : null;
  }
  return await LinkedGroupModel.findByIdAndUpdate(id, updateData, { new: true });
}

export const deleteLinkedGroup = async (id: string): Promise<LinkedGroupType | null> => {
  return await LinkedGroupModel.findByIdAndDelete(id);
}

// --- AlertType queries ---

export const getAlertTypes = async (onlyActive = false): Promise<AlertTypeDoc[]> => {
  const filter: any = {};
  if (onlyActive) filter.activo = true;
  return await AlertTypeModel.find(filter).sort({ nombre: 1 });
}

export const getAlertTypeBySlug = async (slug: string): Promise<AlertTypeDoc | null> => {
  const normalized = slug.toLowerCase().trim();
  // Compatibilidad con posible plural 'obstaculos'
  return await AlertTypeModel.findOne({
    $or: [{ slug: normalized }, { slug: normalized.replace(/s$/, '') }]
  });
}

export const createAlertType = async (data: AlertTypeDoc): Promise<AlertTypeDoc> => {
  const doc = new AlertTypeModel(data);
  return await doc.save();
}

export const updateAlertType = async (id: string, data: Partial<AlertTypeDoc>): Promise<AlertTypeDoc | null> => {
  return await AlertTypeModel.findByIdAndUpdate(id, data, { new: true });
}

export const deleteAlertType = async (id: string): Promise<AlertTypeDoc | null> => {
  return await AlertTypeModel.findByIdAndDelete(id);
}

export const seedDefaultAlertTypes = async () => {
  const count = await AlertTypeModel.countDocuments();
  if (count > 0) return;

  const defaults: AlertTypeDoc[] = [
    { slug: 'retenciones', nombre: 'Retenciones', icono: '🟣', color: '#8a4fff', activo: true },
    { slug: 'accidente', nombre: 'Accidente', icono: '🔴', color: '#ff4747', activo: true },
    { slug: 'obras', nombre: 'Obras', icono: '🟡', color: '#ffeb38', activo: true },
    { slug: 'viacortada', nombre: 'Vía cortada', icono: '🟠', color: '#ff7e33', activo: true },
    { slug: 'obstaculo', nombre: 'Obstáculo', icono: '🔵', color: '#184b7a', activo: true },
    { slug: 'otro', nombre: 'Otro', icono: '🟤', color: '#592d00', activo: true }
  ];

  await AlertTypeModel.insertMany(defaults);
  console.log('Tipos de alerta iniciales creados en MongoDB.');
}




export const createUser = async (data: UserType) => {
  try {
    const nuevoUsuario = new UserModel(data);
    await nuevoUsuario.save() // Guarda el usuario

    return nuevoUsuario || null
  } catch (error) {
    return null
    console.log(error);
  }
}
export const TelegramUserInDb = async (id_telegram: number): Promise<boolean> => {
  try {
    const user = await UserModel.findOne({ id_telegram: id_telegram });
    return user ? true : false;
  } catch (error) {
    console.log(error);
    return false
  }

}
export const selectFavoriteIsland = async (id_user: ObjectId, island: string): Promise<Boolean> => {
  try {
    const user: Document<UserType> | null = await UserModel.findByIdAndUpdate(id_user, { favorite_isle: island },)
    return user ? true : false;
  } catch (error) {
    console.log(error)
    return false
  }


}


export const userFromIdTelegram = async (id_telegram: number): Promise<UserType | null> => {
  try {
    const user: UserType | null = await UserModel.findOne({ id_telegram: id_telegram });

    return user
  } catch (error) {
    console.log(error)
    return null
  }


}
export const userFromId = async (userId: string): Promise<UserType | null> => {
  try {
    const objectId = new mongoose.Types.ObjectId(userId);
    const user: UserType | null = await UserModel.findOne({ _id: objectId });
    return user
  } catch (error) {
    console.log(error)
    return null
  }
}
export const updateFavIsle = async (userId: string, idIsle: string): Promise<UserType | null> => {
  try {
    const objectId = new mongoose.Types.ObjectId(userId);
    const user: UserType | null = await UserModel.findOneAndUpdate(({ _id: objectId }), { favorite_isle: idIsle }, { new: true });
    return user
  } catch (error) {
    console.log(error)
    return null
  }

}

export const reportFromID = async (id: string): Promise<ReportType | null> => {
  try {
    //Obtener el reporte con los datos del usuario reportado
    const report: ReportType | null = await ReportModel.findOne({ report_id: id }

    ).populate("user_reported"); // Llena los datos del usuario relacionado
    ;

    return report
  } catch (error) {
    console.log(error)
    return null
  }

}

export const updateReport = async (report: ReportType): Promise<ReportType | null> => {
  try {
    const reportUpdated = await ReportModel.findByIdAndUpdate(report._id, report, { new: true });
    return reportUpdated
  } catch (error) {
    console.log(error)
    return null
  }

}



export const createReport = async (data: ReportType): Promise<ReportType | null> => {
  try {
    const newReport = new ReportModel(data);
    return await newReport.save()
  } catch (error) {
    console.log(error);
    return null
  }
}

