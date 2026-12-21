<template>
	<div class="main-layout-container">
		<HeaderRow/>
        <q-banner v-if="store.trafficError" class="bg-orange-1" role="status">
            Не удалось обновить статистику подключений
        </q-banner>
		<div class="users">
			<div
				v-for="user in filteredUsers"
				:id="`user-${user.id}`"
				:key="user.id"
			>
				<UserView
                    :user="user"
                    :servers="store.servers"
                    :traffic="store.connectionTraffic[user.id]"
                />
			</div>

			<div v-if="searchingConfigs && filteredUsers.length === 0" class="empty-search" role="status">
				<q-spinner size="28px"/>
				<span>Поиск по конфигурациям…</span>
			</div>
			<q-banner v-else-if="configSearchError" class="bg-orange-1" role="status">
				Не удалось выполнить поиск по конфигурациям
			</q-banner>
			<div v-else-if="filteredUsers.length === 0" class="empty-search">
				<q-icon name="search_off" size="28px"/>
				<span>Ничего не найдено</span>
			</div>
		</div>
	</div>
</template>

<script lang="ts">
import UserView from "../components/main-window/UserView.vue";
import {useStore} from "../store/index";
import HeaderRow from "../components/main-window/HeaderRow.vue";
import {computed, onMounted, onUnmounted, ref, watch} from "vue";
import axios from "axios";

export default {
	name: "MainLayout",
	components: {UserView, HeaderRow},

	setup() {
		const store = useStore()
		store.fetchData()
		let trafficTimer: number | undefined
		let unmounted = false

		async function refreshTraffic() {
			await store.fetchConnectionTraffic()
			if (!unmounted) trafficTimer = window.setTimeout(refreshTraffic, 60_000)
		}

		onMounted(refreshTraffic)
		onUnmounted(() => {
			unmounted = true
			window.clearTimeout(trafficTimer)
		})

		const query = computed(() => String(store.searchQuery ?? "").trim().toLowerCase())
		const configMatches = ref(new Set<number>())
		const searchingConfigs = ref(false)
		const configSearchError = ref(false)

		watch([query, () => store.configSearchRevision], async ([value], _, onCleanup) => {
			configMatches.value = new Set()
			configSearchError.value = false
			searchingConfigs.value = value !== ""
			if (!value) return

			const request = new AbortController()
			onCleanup(() => request.abort())
			try {
				const {data} = await axios.post<number[]>("/api/v1/users/search-by-config",
					{query: value}, {signal: request.signal})
				if (!Array.isArray(data)) throw new Error("Некорректный результат поиска")
				if (!request.signal.aborted) configMatches.value = new Set(data)
			} catch {
				if (!request.signal.aborted) configSearchError.value = true
			} finally {
				if (!request.signal.aborted) searchingConfigs.value = false
			}
		}, {immediate: true})

		const filteredUsers = computed(() => {
			if (!query.value) return store.users
			return store.users.filter(user => configMatches.value.has(user.id) || [
				user.name,
				user.secretKey,
				user.isEnabled ? "вкл enabled" : "выкл disabled",
			].some(value => String(value ?? "").toLowerCase().includes(query.value)))
		})

		return {store, filteredUsers, searchingConfigs, configSearchError}
	},
}
</script>

<style scoped>
.main-layout-container {
	width: 60%;
}

.users {
	justify-content: center;
	display: flex;
	align-content: normal;
	flex-direction: column;
	margin-top: 40px;
	gap: 40px;
}

.empty-search {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 10px;
	padding: 48px 0;
	color: #8a8a8a;
	font-size: 16px;
}
</style>
