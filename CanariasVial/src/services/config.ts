import axios from 'axios';

export interface LinkedGroupItem {
    _id?: string;
    nombre: string;
    isla_id: string;
    telegram_env: 'prod' | 'test';
    id_grupo: string;
    id_topic?: string | null;
    id_canal: string;
    activo?: boolean;
}

export interface AlertTypeItem {
    _id?: string;
    slug: string;
    nombre: string;
    icono: string;
    color?: string;
    activo?: boolean;
}

const baseUrl = () => import.meta.env.VITE_APP_Web_IP;

const adminHeaders = (adminKey: string) => ({
    'Content-Type': 'application/json',
    'x-admin-key': adminKey
});

export const getPendingAlerts = async (adminKey: string) => {
    return axios.get(`${baseUrl()}/alertas/tipo/pending`, {
        headers: adminHeaders(adminKey)
    });
};

export const acceptAlertAdmin = async (idAlerta: string, adminKey: string) => {
    return axios.post(
        `${baseUrl()}/alertas/accept`,
        { id_alerta: idAlerta },
        { headers: adminHeaders(adminKey) }
    );
};

export const rejectAlertAdmin = async (idAlerta: string, adminKey: string) => {
    return axios.post(
        `${baseUrl()}/alertas/reject`,
        { id_alerta: idAlerta },
        { headers: adminHeaders(adminKey) }
    );
};

export const getLinkedGroups = async () => {
    return axios.get<LinkedGroupItem[]>(`${baseUrl()}/config/linked-groups`);
};

export const createLinkedGroup = async (payload: LinkedGroupItem, adminKey: string) => {
    return axios.post<LinkedGroupItem>(`${baseUrl()}/config/linked-groups`, payload, {
        headers: adminHeaders(adminKey)
    });
};

export const updateLinkedGroup = async (
    id: string,
    payload: Partial<LinkedGroupItem>,
    adminKey: string
) => {
    return axios.put<LinkedGroupItem>(`${baseUrl()}/config/linked-groups/${id}`, payload, {
        headers: adminHeaders(adminKey)
    });
};

export const deleteLinkedGroup = async (id: string, adminKey: string) => {
    return axios.delete(`${baseUrl()}/config/linked-groups/${id}`, {
        headers: adminHeaders(adminKey)
    });
};

export const getAlertTypes = async () => {
    return axios.get<AlertTypeItem[]>(`${baseUrl()}/config/alert-types`);
};

export const createAlertType = async (payload: AlertTypeItem, adminKey: string) => {
    return axios.post<AlertTypeItem>(`${baseUrl()}/config/alert-types`, payload, {
        headers: adminHeaders(adminKey)
    });
};

export const updateAlertType = async (
    id: string,
    payload: Partial<AlertTypeItem>,
    adminKey: string
) => {
    return axios.put<AlertTypeItem>(`${baseUrl()}/config/alert-types/${id}`, payload, {
        headers: adminHeaders(adminKey)
    });
};

export const deleteAlertType = async (id: string, adminKey: string) => {
    return axios.delete(`${baseUrl()}/config/alert-types/${id}`, {
        headers: adminHeaders(adminKey)
    });
};

