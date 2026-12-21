<template>
    <div v-if="summary?.shared" class="traffic-summary">
        Общий счётчик нескольких конфигураций · см. итог сервера
    </div>
    <div v-else class="traffic-summary">
        <span :class="{online: summary?.online === true}">
            {{ summary?.online === true ? 'В сети' : summary?.online === false ? 'Не в сети' : 'Статус неизвестен' }}
        </span>
        <span v-if="summary?.upPerSecond != null || summary?.downPerSecond != null"
              title="Средняя скорость между двумя опросами серверной панели">
            Сейчас ↑ {{ format(summary.upPerSecond, true) }} ↓ {{ format(summary.downPerSecond, true) }}
        </span>
        <span v-if="summary?.totalUp != null || summary?.totalDown != null">
            Всего ↑ {{ format(summary.totalUp) }} ↓ {{ format(summary.totalDown) }}
        </span>
        <span v-else>Нет данных о трафике</span>
        <span v-if="summary?.partial && summary.sampledAt">Данные частичные</span>
        <time v-if="summary?.sampledAt" :datetime="summary.sampledAt" :title="sampledDate">
            {{ sampledTime }}
        </time>
    </div>
</template>

<script setup lang="ts">
import {computed} from "vue";
import type {TrafficSummary} from "../../models/ConnectionTraffic";

const props = defineProps<{summary?: TrafficSummary}>();
const numberFormat = new Intl.NumberFormat("ru", {maximumFractionDigits: 1});
const units = ["Б", "КиБ", "МиБ", "ГиБ", "ТиБ", "ПиБ"];

const sampledDate = computed(() => props.summary?.sampledAt
    ? new Date(props.summary.sampledAt).toLocaleString("ru-RU") : "");

const sampledTime = computed(() => props.summary?.sampledAt
    ? new Date(props.summary.sampledAt).toLocaleTimeString("ru-RU", {hour: "2-digit", minute: "2-digit"}) : "");

function format(bytes: number | null, perSecond = false): string {
    if (bytes == null) return "—";
    let unit = 0;
    while (bytes >= 1024 && unit < units.length - 1) {
        bytes /= 1024;
        unit++;
    }
    return `${numberFormat.format(bytes)} ${units[unit]}${perSecond ? "/с" : ""}`;
}
</script>

<style scoped>
.traffic-summary {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
    color: #555;
    font-size: 13px;
    line-height: 1.5;
}

.online {
    color: #087647;
    font-weight: 600;
}

time {
    color: #666;
}
</style>
