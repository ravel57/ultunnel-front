import {defineStore} from "pinia";
import {User} from "../models/User";
import {ProxyServer} from "../models/ProxyServer";
import axios from "axios";
import {ProxyType} from "../models/ProxyType";
import {ProxyTypeValue} from "../models/ProxyTypeValue";
import {ProxyProtocol} from "../models/ProxyProtocol";
import type {TrafficSummary, UserConnectionTraffic} from "../models/ConnectionTraffic";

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
    }),

    getters: {},

    actions: {
        async fetchUsers() {
            const response = await axios.get('/api/v1/get-all-users');
            this.users = Array.isArray(response.data) ? response.data : [];
            this.users.forEach((user: User) => {
                user.createdDate = new Date(user.createdDate);
                user.nextPaymentDate = new Date(user.nextPaymentDate);
                user.proxiesConfigs = Array.isArray(user.proxiesConfigs)
                    ? user.proxiesConfigs
                    : [];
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
            const response = await axios.get('/api/v1/get-all-servers');
            this.servers = Array.isArray(response.data)
                ? response.data as ProxyServer[]
                : [];

            this.servers.forEach((server: ProxyServer) => {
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
        },

        async fetchData() {
            const results = await Promise.allSettled([
                this.fetchUsers(),
                this.fetchServers(),
            ]);

            results.forEach(result => {
                if (result.status === "rejected") {
                    console.error(result.reason);
                }
            });
        }
    }
});
