<template>
    <div class="admin-container">
        <header class="admin-header">
            <h2>Panel de Administración</h2>
            <div v-if="isAuthenticated" class="header-actions">
                <button class="btn-secondary" @click="cargarTodo">Actualizar</button>
                <button class="btn-danger" @click="logout">Salir</button>
            </div>
        </header>

        <section v-if="!isAuthenticated" class="card login-card">
            <h3>Acceso Administrador</h3>
            <p>Introduce tu <code>ADMIN_API_KEY</code> configurada en el servidor.</p>
            <form @submit.prevent="login" class="inline-form">
                <input
                    v-model="keyInput"
                    type="password"
                    placeholder="Clave de administrador"
                    required
                />
                <button type="submit" class="btn-primary">Entrar</button>
            </form>
            <p v-if="errorMsg" class="error-msg">{{ errorMsg }}</p>
        </section>

        <main v-else class="admin-content">
            <p v-if="statusMsg" class="status-msg">{{ statusMsg }}</p>
            <p v-if="errorMsg" class="error-msg">{{ errorMsg }}</p>

            <!-- 1. ALERTAS PENDIENTES -->
            <section class="card">
                <h3>Alertas Pendientes ({{ alertas.length }})</h3>
                <p v-if="alertas.length === 0" class="empty">No hay alertas pendientes de aprobación.</p>
                <div v-for="alerta in alertas" :key="alerta._id" class="item-row">
                    <div class="item-info">
                        <strong>[{{ alerta.isla?.toUpperCase() }}] {{ alerta.tipo_alerta }}</strong>
                        <p>{{ alerta.alerta }}</p>
                        <small>ID: {{ alerta._id }}</small>
                    </div>
                    <div class="item-actions">
                        <button class="btn-success" @click="aceptarAlerta(alerta._id)">✅ Aprobar</button>
                        <button class="btn-danger" @click="rechazarAlerta(alerta._id)">❌ Rechazar</button>
                    </div>
                </div>
            </section>

            <!-- 2. GRUPOS VINCULADOS -->
            <section class="card">
                <h3>Grupos Vinculados ({{ groups.length }})</h3>
                <form @submit.prevent="crearGrupo" class="grid-form">
                    <input v-model="newGroup.nombre" placeholder="Nombre (ej: Tenerife)" required />
                    <input v-model="newGroup.isla_id" placeholder="Isla ID (ej: tnf)" required />
                    <select v-model="newGroup.telegram_env">
                        <option value="prod">Producción (prod)</option>
                        <option value="test">Test Server (test)</option>
                    </select>
                    <input v-model="newGroup.id_grupo" placeholder="ID Grupo (-100...)" required />
                    <input v-model="newGroup.id_topic" placeholder="ID Topic (opcional)" />
                    <input v-model="newGroup.id_canal" placeholder="ID Canal destino (-100...)" required />
                    <button type="submit" class="btn-primary">Añadir grupo</button>
                </form>

                <div v-for="g in groups" :key="g._id" class="item-row">
                    <div class="item-info">
                        <strong>
                            {{ g.nombre }} ({{ g.isla_id }})
                            <span class="badge" :class="g.telegram_env">{{ g.telegram_env }}</span>
                            <span class="badge" :class="g.activo ? 'on' : 'off'">
                                {{ g.activo ? 'activo' : 'inactivo' }}
                            </span>
                        </strong>
                        <p>
                            Grupo: <code>{{ g.id_grupo }}</code>
                            <span v-if="g.id_topic"> | Topic: <code>{{ g.id_topic }}</code></span>
                            → Canal: <code>{{ g.id_canal }}</code>
                        </p>
                    </div>
                    <div class="item-actions">
                        <button class="btn-secondary" @click="toggleGrupo(g)">
                            {{ g.activo ? 'Desactivar' : 'Activar' }}
                        </button>
                        <button class="btn-danger" @click="borrarGrupo(g._id!)">Eliminar</button>
                    </div>
                </div>
            </section>

            <!-- 3. TIPOS DE ALERTA -->
            <section class="card">
                <h3>Tipos de Alerta ({{ alertTypes.length }})</h3>
                <form @submit.prevent="crearTipo" class="grid-form">
                    <input v-model="newType.slug" placeholder="Slug (ej: accidente)" required />
                    <input v-model="newType.nombre" placeholder="Nombre (ej: Accidente)" required />
                    <input v-model="newType.icono" placeholder="Emoji (ej: 🔴)" required />
                    <input v-model="newType.color" type="color" title="Color" />
                    <button type="submit" class="btn-primary">Añadir tipo</button>
                </form>

                <div v-for="t in alertTypes" :key="t._id" class="item-row">
                    <div class="item-info">
                        <strong>{{ t.icono }} {{ t.nombre }} (<code>{{ t.slug }}</code>)</strong>
                        <span class="badge" :class="t.activo ? 'on' : 'off'">
                            {{ t.activo ? 'activo' : 'inactivo' }}
                        </span>
                    </div>
                    <div class="item-actions">
                        <button class="btn-secondary" @click="toggleTipo(t)">
                            {{ t.activo ? 'Desactivar' : 'Activar' }}
                        </button>
                        <button class="btn-danger" @click="borrarTipo(t._id!)">Eliminar</button>
                    </div>
                </div>
            </section>
        </main>
    </div>
</template>

<script lang="ts" setup>
import { onMounted, ref } from 'vue';
import type { AlertaType } from '@/models/Alerts';
import * as configService from '@/services/config';
import type { LinkedGroupItem, AlertTypeItem } from '@/services/config';

const STORAGE_KEY = 'canariasvial_admin_key';

const adminKey = ref<string>(localStorage.getItem(STORAGE_KEY) || '');
const keyInput = ref<string>('');
const isAuthenticated = ref<boolean>(false);
const statusMsg = ref<string>('');
const errorMsg = ref<string>('');

const alertas = ref<AlertaType[]>([]);
const groups = ref<LinkedGroupItem[]>([]);
const alertTypes = ref<AlertTypeItem[]>([]);

const newGroup = ref<LinkedGroupItem>({
    nombre: '',
    isla_id: '',
    telegram_env: 'prod',
    id_grupo: '',
    id_topic: '',
    id_canal: '',
    activo: true
});

const newType = ref<AlertTypeItem>({
    slug: '',
    nombre: '',
    icono: '🔴',
    color: '#ff4747',
    activo: true
});

const notify = (msg: string) => {
    errorMsg.value = '';
    statusMsg.value = msg;
    setTimeout(() => {
        if (statusMsg.value === msg) statusMsg.value = '';
    }, 3000);
};

const cargarTodo = async () => {
    errorMsg.value = '';
    try {
        const [resAlertas, resGroups, resTypes] = await Promise.all([
            configService.getPendingAlerts(adminKey.value),
            configService.getLinkedGroups(),
            configService.getAlertTypes()
        ]);
        alertas.value = resAlertas.data || [];
        groups.value = resGroups.data || [];
        alertTypes.value = resTypes.data || [];
        isAuthenticated.value = true;
    } catch (err: any) {
        if (err?.response?.status === 403 || err?.response?.status === 401) {
            isAuthenticated.value = false;
            errorMsg.value = 'Clave de administrador incorrecta.';
        } else {
            errorMsg.value = 'No se pudo conectar con el servidor.';
        }
    }
};

const login = async () => {
    adminKey.value = keyInput.value.trim();
    localStorage.setItem(STORAGE_KEY, adminKey.value);
    await cargarTodo();
};

const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    adminKey.value = '';
    keyInput.value = '';
    isAuthenticated.value = false;
};

const aceptarAlerta = async (id: string) => {
    try {
        await configService.acceptAlertAdmin(id, adminKey.value);
        notify('Alerta aprobada y publicada.');
        await cargarTodo();
    } catch (err: any) {
        errorMsg.value = err?.response?.data || 'Error al aprobar la alerta.';
    }
};

const rechazarAlerta = async (id: string) => {
    try {
        await configService.rejectAlertAdmin(id, adminKey.value);
        notify('Alerta rechazada.');
        await cargarTodo();
    } catch (err: any) {
        errorMsg.value = err?.response?.data || 'Error al rechazar la alerta.';
    }
};

const crearGrupo = async () => {
    try {
        await configService.createLinkedGroup(
            {
                ...newGroup.value,
                id_topic: newGroup.value.id_topic?.trim() || null
            },
            adminKey.value
        );
        newGroup.value = {
            nombre: '',
            isla_id: '',
            telegram_env: 'prod',
            id_grupo: '',
            id_topic: '',
            id_canal: '',
            activo: true
        };
        notify('Grupo vinculado creado.');
        await cargarTodo();
    } catch (err: any) {
        errorMsg.value = err?.response?.data || 'Error al crear grupo vinculado.';
    }
};

const toggleGrupo = async (g: LinkedGroupItem) => {
    if (!g._id) return;
    await configService.updateLinkedGroup(g._id, { activo: !g.activo }, adminKey.value);
    await cargarTodo();
};

const borrarGrupo = async (id: string) => {
    await configService.deleteLinkedGroup(id, adminKey.value);
    notify('Grupo eliminado.');
    await cargarTodo();
};

const crearTipo = async () => {
    try {
        await configService.createAlertType(newType.value, adminKey.value);
        newType.value = { slug: '', nombre: '', icono: '🔴', color: '#ff4747', activo: true };
        notify('Tipo de alerta creado.');
        await cargarTodo();
    } catch (err: any) {
        errorMsg.value = err?.response?.data || 'Error al crear tipo de alerta.';
    }
};

const toggleTipo = async (t: AlertTypeItem) => {
    if (!t._id) return;
    await configService.updateAlertType(t._id, { activo: !t.activo }, adminKey.value);
    await cargarTodo();
};

const borrarTipo = async (id: string) => {
    await configService.deleteAlertType(id, adminKey.value);
    notify('Tipo de alerta eliminado.');
    await cargarTodo();
};

onMounted(() => {
    if (adminKey.value) {
        cargarTodo();
    }
});
</script>

<style scoped>
.admin-container {
    max-width: 960px;
    margin: 0 auto;
    padding: 1.5rem 1rem;
}

.admin-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1.5rem;
}

.header-actions {
    display: flex;
    gap: 0.5rem;
}

.card {
    background-color: var(--color-background-soft, #1e1e24);
    border: 1px solid var(--color-border, #333);
    border-radius: 0.75rem;
    padding: 1.25rem;
    margin-bottom: 1.5rem;
}

.card h3 {
    margin-top: 0;
    margin-bottom: 1rem;
}

.inline-form {
    display: flex;
    gap: 0.5rem;
    margin-top: 0.75rem;
}

.grid-form {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 0.5rem;
    margin-bottom: 1rem;
}

input,
select {
    padding: 0.5rem 0.65rem;
    border-radius: 0.4rem;
    border: 1px solid #444;
    background: var(--color-background, #141418);
    color: inherit;
}

button {
    padding: 0.5rem 0.85rem;
    border: none;
    border-radius: 0.4rem;
    cursor: pointer;
    font-weight: 600;
}

.btn-primary {
    background: #3b82f6;
    color: #fff;
}

.btn-success {
    background: #16a34a;
    color: #fff;
}

.btn-danger {
    background: #dc2626;
    color: #fff;
}

.btn-secondary {
    background: #4b5563;
    color: #fff;
}

.item-row {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 1rem;
    padding: 0.75rem 0;
    border-top: 1px solid rgba(255, 255, 255, 0.08);
    flex-wrap: wrap;
}

.item-info p {
    margin: 0.25rem 0;
}

.item-actions {
    display: flex;
    gap: 0.5rem;
}

.badge {
    display: inline-block;
    font-size: 0.75rem;
    padding: 0.15rem 0.45rem;
    border-radius: 0.35rem;
    margin-left: 0.35rem;
    text-transform: uppercase;
}

.badge.prod {
    background: #2563eb;
    color: #fff;
}

.badge.test {
    background: #d97706;
    color: #fff;
}

.badge.on {
    background: #15803d;
    color: #fff;
}

.badge.off {
    background: #52525b;
    color: #fff;
}

.status-msg {
    color: #22c55e;
    margin-bottom: 1rem;
}

.error-msg {
    color: #ef4444;
    margin-bottom: 1rem;
}

.empty {
    opacity: 0.7;
}
</style>
