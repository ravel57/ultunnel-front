export interface TrafficSummary {
    online: boolean | null
    upPerSecond: number | null
    downPerSecond: number | null
    totalUp: number | null
    totalDown: number | null
    sampledAt: string | null
    partial: boolean
    shared: boolean
}

export interface UserConnectionTraffic {
    total: TrafficSummary
    servers: Record<number, TrafficSummary>
    configs: Record<number, TrafficSummary>
}
