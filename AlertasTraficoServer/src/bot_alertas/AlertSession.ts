import { TelegramEnv } from '../models/linkedGroup';

export interface AlertSession {
    sessionId?: string;
    userId: number;
    alerta: string;
    type?: string;
    isla?: string;
    grupo?: string;
    linkedGroupId?: string;
    telegramEnv?: TelegramEnv;
    createdAt?: number;
}

class AlertSessionManager {
    private sessions: AlertSession[] = [];

    generateUniqueId(): string {
        return 'as' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    }

    startAlertSession(alerta: AlertSession): string {
        const sessionId = this.generateUniqueId();
        alerta.sessionId = sessionId;
        alerta.createdAt = Date.now();
        this.cleanupExpired();
        this.sessions.push(alerta);
        return sessionId;
    }

    getSession(sessionID: string): AlertSession | undefined {
        this.cleanupExpired();
        return this.sessions.find(s => s.sessionId === sessionID);
    }

    endSession(sessionId: string): void {
        this.sessions = this.sessions.filter(s => s.sessionId !== sessionId);
    }

    getAllSession(): AlertSession[] {
        this.cleanupExpired();
        return this.sessions;
    }

    private cleanupExpired(): void {
        const ttlMs = 30 * 60 * 1000; // 30 minutos
        const now = Date.now();
        this.sessions = this.sessions.filter(s => !s.createdAt || now - s.createdAt < ttlMs);
    }
}

const alertInstance = new AlertSessionManager();
export default alertInstance;
