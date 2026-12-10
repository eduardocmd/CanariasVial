import { Request, Response } from 'express';
import * as dbQueries from '../../database/dbQueries';

// --- Linked Groups ---

export const getLinkedGroups = async (req: Request, res: Response) => {
    try {
        const onlyActive = req.query.active === 'true';
        const groups = await dbQueries.getLinkedGroups(onlyActive);
        res.status(200).send(groups);
    } catch (error) {
        console.error('Error al obtener grupos vinculados:', error);
        res.status(500).send('Error al obtener grupos vinculados');
    }
};

export const createLinkedGroup = async (req: Request, res: Response) => {
    try {
        const { nombre, isla_id, telegram_env, id_grupo, id_topic, id_canal, activo } = req.body;
        if (!nombre || !isla_id || !id_grupo || !id_canal) {
            return res.status(400).send('Faltan campos obligatorios: nombre, isla_id, id_grupo, id_canal.');
        }

        const created = await dbQueries.createLinkedGroup({
            nombre,
            isla_id,
            telegram_env: telegram_env === 'test' ? 'test' : 'prod',
            id_grupo: String(id_grupo),
            id_topic: id_topic ? String(id_topic) : null,
            id_canal: String(id_canal),
            activo: activo !== undefined ? Boolean(activo) : true
        });
        res.status(201).send(created);
    } catch (error) {
        console.error('Error al crear grupo vinculado:', error);
        res.status(500).send('Error al crear grupo vinculado');
    }
};

export const updateLinkedGroup = async (req: Request, res: Response) => {
    try {
        const updated = await dbQueries.updateLinkedGroup(req.params.id, req.body);
        if (!updated) return res.status(404).send('Grupo vinculado no encontrado');
        res.status(200).send(updated);
    } catch (error) {
        console.error('Error al actualizar grupo vinculado:', error);
        res.status(500).send('Error al actualizar grupo vinculado');
    }
};

export const deleteLinkedGroup = async (req: Request, res: Response) => {
    try {
        const deleted = await dbQueries.deleteLinkedGroup(req.params.id);
        if (!deleted) return res.status(404).send('Grupo vinculado no encontrado');
        res.status(200).send({ deleted: true, id: req.params.id });
    } catch (error) {
        console.error('Error al eliminar grupo vinculado:', error);
        res.status(500).send('Error al eliminar grupo vinculado');
    }
};

// --- Alert Types ---

export const getAlertTypes = async (req: Request, res: Response) => {
    try {
        const onlyActive = req.query.active === 'true';
        const types = await dbQueries.getAlertTypes(onlyActive);
        res.status(200).send(types);
    } catch (error) {
        console.error('Error al obtener tipos de alerta:', error);
        res.status(500).send('Error al obtener tipos de alerta');
    }
};

export const createAlertType = async (req: Request, res: Response) => {
    try {
        const { slug, nombre, icono, color, activo } = req.body;
        if (!slug || !nombre || !icono) {
            return res.status(400).send('Faltan campos obligatorios: slug, nombre, icono.');
        }

        const created = await dbQueries.createAlertType({
            slug,
            nombre,
            icono,
            color: color || '#592d00',
            activo: activo !== undefined ? Boolean(activo) : true
        });
        res.status(201).send(created);
    } catch (error: any) {
        if (error?.code === 11000) {
            return res.status(409).send('Ya existe un tipo de alerta con ese slug.');
        }
        console.error('Error al crear tipo de alerta:', error);
        res.status(500).send('Error al crear tipo de alerta');
    }
};

export const updateAlertType = async (req: Request, res: Response) => {
    try {
        const updated = await dbQueries.updateAlertType(req.params.id, req.body);
        if (!updated) return res.status(404).send('Tipo de alerta no encontrado');
        res.status(200).send(updated);
    } catch (error) {
        console.error('Error al actualizar tipo de alerta:', error);
        res.status(500).send('Error al actualizar tipo de alerta');
    }
};

export const deleteAlertType = async (req: Request, res: Response) => {
    try {
        const deleted = await dbQueries.deleteAlertType(req.params.id);
        if (!deleted) return res.status(404).send('Tipo de alerta no encontrado');
        res.status(200).send({ deleted: true, id: req.params.id });
    } catch (error) {
        console.error('Error al eliminar tipo de alerta:', error);
        res.status(500).send('Error al eliminar tipo de alerta');
    }
};

