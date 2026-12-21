<template>
	<q-expansion-item v-model="expanded" style="margin-top: 16px; border-radius: 8px">
		<template v-slot:header>
			<q-item-section style="padding-left: 0;" avatar>
				<img src="../../../public/svg/server.svg" alt="server"/>
			</q-item-section>
			<q-item-section>
				<span style="font-size: 18px;font-weight: 550;">{{ server.name }}</span>
				<TrafficSummary v-if="traffic" :summary="traffic"/>
			</q-item-section>
		</template>
		<q-card v-if="expanded">
			<q-banner v-if="entry?.error" class="bg-red-1 text-negative" role="alert">
				{{ entry.error }}
				<template #action>
					<q-btn flat no-caps label="Повторить" @click="loadConfigs"/>
				</template>
			</q-banner>
			<div v-else-if="!entry?.configs" class="q-pa-md" role="status">
				<q-spinner class="q-mr-sm"/>
				Загрузка конфигураций…
			</div>
			<div v-else class="flex" style="margin-top: 12px;gap: 16px">
				<ProxyCard
					v-for="protocol in server.proxies"
					:key="protocol.id"
					:protocol="protocol"
					:server="server"
					:user="user"
					:configs="entry.configs"
					:config-traffic="configTraffic"
				/>
			</div>
		</q-card>
	</q-expansion-item>
</template>

<script setup lang="ts">
import {computed, ref, watchEffect} from "vue";
import ProxyCard from "./ProxyCard.vue";
import TrafficSummary from "./TrafficSummary.vue";
import type {TrafficSummary as TrafficStats} from "../../models/ConnectionTraffic";
import type {ProxyServer} from "../../models/ProxyServer";
import type {User} from "../../models/User";
import {useStore} from "../../store";

const props = defineProps<{
	server: ProxyServer
	user: User
	traffic?: TrafficStats
	configTraffic?: Record<number, TrafficStats>
}>();
const store = useStore();
const expanded = ref(false);
const entry = computed(() => store.userConfigs[props.user.id]?.[props.server.id]);

function loadConfigs() {
	return store.loadUserConfigs(props.user.id, props.server.id);
}

watchEffect(() => {
	if (expanded.value && !entry.value) void loadConfigs();
});
</script>


<style scoped>
::v-deep(.q-item) {
	padding-left: 0;
	padding-right: 0;
	border-radius: 8px;
}

::v-deep(.q-item__section--side) {
	padding-right: 0;
}

::v-deep(.q-item__section--avatar) {
	min-width: 0;
}

::v-deep(.q-item__section) {
	padding-right: 8px;
}
</style>