import { Context, Telegraf, Markup } from 'telegraf';
import * as alertsHandlers from './alertsHandlers';
import * as dbQueries from '../database/dbQueries';
import { UserType } from '../models/user';
import { TelegramEnv } from '../models/linkedGroup';

class BotManager {
    public bots: Partial<Record<TelegramEnv, Telegraf>> = {};
    private tokens: Partial<Record<TelegramEnv, string>> = {};

    constructor() {
        const prodToken = process.env.BOT_TOKEN?.trim();
        const testToken = process.env.BOT_TOKEN_DEV?.trim();

        if (prodToken) {
            this.tokens.prod = prodToken;
            this.bots.prod = new Telegraf(prodToken);
            this.registerHandlers(this.bots.prod, 'prod');
        }

        if (testToken) {
            this.tokens.test = testToken;
            this.bots.test = new Telegraf(testToken, {
                telegram: { testEnv: true }
            });
            this.registerHandlers(this.bots.test, 'test');
        }

        if (!prodToken && !testToken) {
            throw new Error('Debes definir al menos BOT_TOKEN o BOT_TOKEN_DEV en las variables de entorno.');
        }
    }

    public get bot(): Telegraf {
        const instance = this.bots.prod || this.bots.test;
        if (!instance) throw new Error('No hay ninguna instancia de bot inicializada.');
        return instance;
    }

    public get botToken(): string | undefined {
        return this.tokens.prod || this.tokens.test;
    }

    public getTokens(): string[] {
        return Object.values(this.tokens).filter((t): t is string => Boolean(t));
    }

    public getBot(env?: TelegramEnv): Telegraf | undefined {
        if (env && this.bots[env]) return this.bots[env];
        return this.bots.prod || this.bots.test;
    }

    private registerHandlers(bot: Telegraf, env: TelegramEnv) {
        bot.start(async (ctx: Context) => {
            await alertsHandlers.userInDb(ctx);
            const nombre = ctx.message?.from.first_name || '';
            try {
                await ctx.reply(
                    `Hola ${nombre}, para crear una alerta escribe #alerta seguido del mensaje en un grupo vinculado.`
                );
            } catch (error) {
                console.log(error);
            }
        });

        // Comandos generales y de alertas
        bot.command('alerta', (ctx) => alertsHandlers.handleAlertCommand(ctx, env));
        bot.command('crearalerta', (ctx) => alertsHandlers.handleAlertCommand(ctx, env));
        bot.command('report', (ctx) => alertsHandlers.reportUser(ctx, bot));
        bot.command('selecisla', (ctx) => alertsHandlers.selectIsle(ctx, env));
        bot.command('id', (ctx) => alertsHandlers.getChatId(ctx));
        bot.hears(/^!?id(@\w+)?$/i, (ctx) => alertsHandlers.getChatId(ctx));

        // Comando rápido para admins: vincular grupo actual a un canal
        bot.command('vincular', (ctx) => alertsHandlers.linkGroupCommand(ctx, env));

        // Escucha de mensajes con #alerta en grupos vinculados
        bot.on('message', async (ctx: Context<any>) => alertsHandlers.createAlertChat(ctx, env));

        // Selección dinámica de tipo de alerta: select_alert:<slug>:<sessionId>
        bot.action(/^select_alert:([^:]+):(.+)$/, async (ctx) => {
            const slug = ctx.match[1];
            const sessionId = ctx.match[2];
            await alertsHandlers.selectedAlert(slug, sessionId, ctx, env);
        });

        // Aprobar / Rechazar alerta por admin desde Telegram
        bot.action(/^approve_alert:(.+)$/, async (ctx) => {
            const alertId = ctx.match[1];
            await alertsHandlers.approveAlertAction(alertId, ctx, env);
        });

        bot.action(/^reject_alert:(.+)$/, async (ctx) => {
            const alertId = ctx.match[1];
            await alertsHandlers.rejectAlertAction(alertId, ctx, env);
        });

        bot.action(/^cancel[_:](.*)$/, async (ctx) => {
            try {
                await ctx.answerCbQuery('Cancelado');
                await ctx.editMessageText(
                    'La acción ha sido cancelada por ' + (ctx.callbackQuery?.from?.first_name || 'un usuario')
                );
            } catch (error) {
                console.error('Error al intentar editar el mensaje:', error);
            }
        });

        bot.action(/^report_(.*)$/, async (ctx) => {
            const id = ctx.match[1];
            const report = await dbQueries.reportFromID(id);
            if (!report) return;

            let usuario = await dbQueries.userFromIdTelegram(ctx.update.callback_query.from.id);
            if (!usuario) {
                const newUser: UserType = {
                    id_telegram: ctx.update.callback_query.from.id,
                    first_name: ctx.update.callback_query.from.first_name,
                    last_name: ctx.update.callback_query.from.last_name,
                    username: ctx.update.callback_query.from.username
                };
                usuario = await dbQueries.createUser(newUser);
            }

            if (!usuario?._id) return;
            report.reports++;
            report.report_by.push(usuario._id);
            await dbQueries.updateReport(report);

            const userReported = report.user_reported as UserType;
            try {
                const mensaje = `Se va a reportar al usuario ${userReported.first_name} por el siguiente motivo: ${report?.reason}.\nAl 3 reporte el usuario será penalizado y al 5 expulsado.\nNº: ${report?.report_id}`;
                await ctx.editMessageText(mensaje, {
                    ...Markup.inlineKeyboard([
                        [Markup.button.callback(`Reportar ${report.reports}`, `report_${report?.report_id}`)],
                        [Markup.button.callback('❌ Cancelar', `cancel_${report?.report_id}`)]
                    ])
                });
            } catch (error) {
                console.error('Error al intentar editar el mensaje:', error);
            }
        });

        bot.action(/^select_isla:(.*)$/, async (ctx) => {
            const idTelegram = ctx.update.callback_query.from.id;
            const selectedIsland = ctx.match[1];
            const user: UserType | null = await dbQueries.userFromIdTelegram(idTelegram);
            if (!user?._id) return;
            const salida = await dbQueries.selectFavoriteIsland(user._id, selectedIsland);
            if (salida) {
                await ctx.editMessageText('Se ha cambiado correctamente tu isla: ' + selectedIsland);
            }
        });
    }

    public async start() {
        const entries = Object.entries(this.bots) as [TelegramEnv, Telegraf][];
        for (const [env, bot] of entries) {
            console.log(`Iniciando bot [${env}]...`);
            bot.launch()
                .then(() => console.log(`Bot [${env}] iniciado correctamente.`))
                .catch((error) => {
                    console.error(`Error al iniciar el bot [${env}]:`, error);
                });
        }
    }
}

const botInstance = new BotManager();
export default botInstance;
