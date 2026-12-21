import {defineStore} from "pinia";
import {User} from "../models/User";
import {ProxyServer} from "../models/ProxyServer";
import axios from "axios";
import {ProxyType} from "../models/ProxyType";
import {ProxyTypeValue} from "../models/ProxyTypeValue";
import {ProxyProtocol} from "../models/ProxyProtocol";
import type {TrafficSummary, UserConnectionTraffic} from "../models/ConnectionTraffic";
import type {UserProxy} from "../models/UserProxy";

interface UserServerConfigs {
    configs: UserProxy[] | null
    error: string | null
}

let initialServersRequest: Promise<void> | undefined;
let serverRequestId = 0;

function normalizeProxyType(value: unknown): ProxyTypeValue | null {
    let normalizedType = "";

    if (typeof value === "string") {
        normalizedType = value.trim().toUpperCase();
    } else if (typeof value === "object" && value !== null && "name" in value) {
        const name = (value as {name?: unknown}).name;
        if (typeof name === "string") {
            normalizedType = name.trim().toUpperCase();
        }
    }

    return normalizedType ? ProxyType[normalizedType] ?? null : null;
}

function withoutCurrentTraffic(summary: TrafficSummary): TrafficSummary {
    return {...summary, online: null, upPerSecond: null, downPerSecond: null, partial: true};
}

function withoutCurrentTrafficById(summaries: Record<number, TrafficSummary>): Record<number, TrafficSummary> {
    return Object.fromEntries(Object.entries(summaries).map(([id, summary]) => [
        id, withoutCurrentTraffic(summary),
    ]));
}

export const useStore = defineStore("main", {
    state: () => ({
        users: [] as User[],
        servers: [] as ProxyServer[],
        searchQuery: "",
        connectionTraffic: {} as Record<number, UserConnectionTraffic>,
        trafficError: false,
        serversLoaded: false,
        userConfigs: {} as Record<number, Record<number, UserServerConfigs>>,
        configSearchRevision: 0,
    }),

    actions: {
        async fetchUsers() {
            const response = await axios.get('/api/v1/get-all-users');
            this.users = Array.isArray(response.data) ? response.data : [];
            this.users.forEach((user: User) => {
                user.createdDate = new Date(user.createdDate);
                user.nextPaymentDate = new Date(user.nextPaymentDate);
            });
        },

        async fetchConnectionTraffic() {
            try {
                const {data} = await axios.get<Record<number, UserConnectionTraffic>>(
                    "/api/v1/connection-traffic", {timeout: 10000}
                );
                if (data == null || typeof data !== "object" || Array.isArray(data)) {
                    throw new Error("Некорректный ответ со статистикой подключений");
                }
                this.connectionTraffic = data;
                this.trafficError = false;
            } catch {
                this.trafficError = true;
                this.connectionTraffic = Object.fromEntries(Object.entries(this.connectionTraffic).map(([id, traffic]) => [
                    id, {
                        total: withoutCurrentTraffic(traffic.total),
                        servers: withoutCurrentTrafficById(traffic.servers),
                        configs: withoutCurrentTrafficById(traffic.configs),
                    },
                ]));
            }
        },

        async fetchServers() {
            const requestId = ++serverRequestId;
            const response = await axios.get<ProxyServer[]>('/api/v1/get-all-servers');
            if (!Array.isArray(response.data)) throw new Error("Не удалось загрузить список серверов");
            if (requestId !== serverRequestId) return;

            response.data.forEach((server: ProxyServer) => {
                const proxies = Array.isArray(server.proxies)
                    ? server.proxies
                    : [];

                // Do not leave proxy.type as null: ProxyCard renders type.name/type.img.
                server.proxies = proxies.reduce<ProxyProtocol[]>((result, proxy) => {
                    if (!proxy || typeof proxy !== "object") {
                        return result;
                    }

                    const type = normalizeProxyType(proxy.type);
                    if (!type) {
                        console.warn("Пропущен прокси с неизвестным type", proxy);
                        return result;
                    }

                    proxy.type = type;
                    result.push(proxy);
                    return result;
                }, []);
            });
            this.servers = response.data;
            this.serversLoaded = true;
        },

        ensureServersLoaded() {
            if (this.serversLoaded) return Promise.resolve();
            initialServersRequest ??= this.fetchServers().finally(() => { initialServersRequest = undefined; });
            return initialServersRequest;
        },

        async loadUserConfigs(userId: number, serverId: number) {
            this.userConfigs[userId] ??= {};
            const byServer = this.userConfigs[userId];
            const previous = byServer[serverId];
            if (previous && !previous.error) return;

            byServer[serverId] = {configs: null, error: null};
            const request = byServer[serverId];
            try {
                const {data} = await axios.get<UserProxy[]>(`/api/v1/users/${userId}/servers/${serverId}/configs`);
                if (!Array.isArray(data)) throw new Error("Не удалось загрузить конфигурации");
                if (this.userConfigs[userId]?.[serverId] === request) request.configs = data;
            } catch (error) {
                if (this.userConfigs[userId]?.[serverId] !== request) return;
                const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined;
                request.error = typeof message === "string" ? message : "Не удалось загрузить конфигурации";
            }
        },

        invalidateUserConfigs(userId: number, serverId?: number) {
            if (serverId == null) delete this.userConfigs[userId];
            else if (this.userConfigs[userId]) delete this.userConfigs[userId][serverId];
            this.configSearchRevision++;
        },

        invalidateServerConfigs(serverId: number) {
            for (const byServer of Object.values(this.userConfigs)) delete byServer[serverId];
            this.configSearchRevision++;
        },

        async fetchData() {
            const results = await Promise.allSettled([
                this.fetchUsers(),
                this.ensureServersLoaded(),
            ]);

            results.forEach(result => {
                if (result.status === "rejected") {
                    console.error(result.reason);
                }
            });
        }
    }
});
