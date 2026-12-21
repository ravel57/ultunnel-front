import {ProxyTypeValue} from "./ProxyTypeValue";

export const ProxyType: Record<string, ProxyTypeValue> = {
    VLESS: {name: "VLESS", img: "v2ray.png"},
    TROJAN: {name: "TROJAN", img: "trojan.png"},
    HYSTERIA2: {name: "HYSTERIA2", img: "hysteria.png"},
    TUIC: {name: "TUIC", img: "hysteria.png"},
    MASQUE: {name: "MASQUE", img: "v2ray.png"},
    ANYTLS: {name: "ANYTLS", img: "trojan.png"},
    SHADOWTLS: {name: "SHADOWTLS", img: "trojan.png"},
    TRUSTTUNNEL: {name: "TRUSTTUNNEL", img: "v2ray.png"},
    SSH: {name: "SSH", img: "ssh.png"},
    WIREGUARD: {name: "WIREGUARD", img: "wireguard.png"},
    AMNEZIA_WG: {name: "AMNEZIA_WG", img: "amnezia-wg.png"},
    NAIVE: {name: "NAIVE", img: "naive.png"},
};

export function proxyTypeName(value: unknown): string {
    const name = typeof value === "object" && value !== null && "name" in value ? value.name : value;
    if (typeof name !== "string") return "";
    const normalized = name.trim().toUpperCase();
    return normalized === "TROJAN2" ? "TROJAN" : normalized;
}
