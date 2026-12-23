import {ProxyTypeValue} from "./ProxyTypeValue";

export const ProxyType: Record<string, ProxyTypeValue> = {
    VLESS: {name: "VLESS", img: "v2ray.png"},
    TROJAN: {name: "TROJAN", img: "trojan.png"},
    HYSTERIA2: {name: "HYSTERIA2", img: "hysteria.png"},
    TUIC: {name: "TUIC", img: "shadowtls.png"},
    MASQUE: {name: "MASQUE", img: "shadowtls.png"},
    ANYTLS: {name: "ANYTLS", img: "shadowtls.png"},
    SHADOWTLS: {name: "SHADOWTLS", img: "shadowtls.png"},
    TRUSTTUNNEL: {name: "TRUSTTUNNEL", img: "trusttunnel.png"},
    SSH: {name: "SSH", img: "ssh.png"},
    WIREGUARD: {name: "WIREGUARD", img: "wireguard.png"},
    AMNEZIA_WG: {name: "AMNEZIA_WG", img: "amnezia-wg.png"},
    OLCRTC: {name: "OLCRTC", img: "shadowtls.png"},
    NAIVE: {name: "NAIVE", img: "naive.png"},
};

export function proxyTypeName(value: unknown): string {
    const name = typeof value === "object" && value !== null && "name" in value ? value.name : value;
    if (typeof name !== "string") return "";
    const normalized = name.trim().toUpperCase();
    return normalized === "TROJAN2" ? "TROJAN" : normalized;
}
