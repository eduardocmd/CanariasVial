import { Request, Response, NextFunction } from 'express';
import HmacSha256 from 'crypto-js/hmac-sha256.js';
import Hex from 'crypto-js/enc-hex.js';
import botInstance from '../../bot_alertas/bot';
import * as dbQueries from '../../database/dbQueries';

export const ensureAuth = (req: Request, res: Response, next: NextFunction) => {
    const webappdata = req.headers['webappinitdata'];

    if (webappdata === undefined || typeof webappdata !== 'string') {
        return res.status(401).send('Hash no válido.');
    }

    const isTelegramValid = checkHash(webappdata);
    if (!isTelegramValid) {
        return res.status(401).send('Datos de Telegram no válidos.');
    }
    next();
};

export const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
    // 1. Acceso simple mediante ADMIN_API_KEY (header x-admin-key)
    const adminKeyHeader = req.headers['x-admin-key'];
    const configuredKey = process.env.ADMIN_API_KEY?.trim();
    if (configuredKey && typeof adminKeyHeader === 'string' && adminKeyHeader === configuredKey) {
        return next();
    }

    // 2. Fallback: si viene desde Telegram WebApp y el usuario es admin en BD
    const webappdata = req.headers['webappinitdata'];
    if (typeof webappdata === 'string' && checkHash(webappdata)) {
        try {
            const q = new URLSearchParams(webappdata);
            const userRaw = q.get('user');
            if (userRaw) {
                const parsed = JSON.parse(userRaw);
                if (parsed?.id && (await dbQueries.isAdminByTelegramId(Number(parsed.id)))) {
                    return next();
                }
            }
        } catch {
            // ignorar error de parseo
        }
    }

    return res.status(403).send('Acceso denegado. Se requiere clave de administrador.');
};

const checkHash = (WebAppData: string): boolean => {
    const q = new URLSearchParams(WebAppData);
    const hash = q.get('hash');
    if (!hash) return false;
    q.delete('hash');
    const v = Array.from(q.entries());
    v.sort(([aN], [bN]) => aN.localeCompare(bN));
    const data_check_string = v.map(([n, val]) => `${n}=${val}`).join('\n');

    const tokens = botInstance.getTokens();
    return tokens.some((token) => {
        const secret_key = HmacSha256(token, 'WebAppData');
        const key = HmacSha256(data_check_string, secret_key).toString(Hex);
        return hash === key;
    });
};
