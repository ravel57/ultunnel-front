<template>
	<div class="user">
		<span class="title">{{ user.name }}</span>
		<div class="toggle-container" :class="{ loading: isToggling }">
			<div
				class="toggle-option"
				:class="{ active: !user.isEnabled }"
				@click="setEnabled(false)"
			>
				Выкл
			</div>
			<div
				class="toggle-option"
				:class="{ active: user.isEnabled }"
				@click="setEnabled(true)"
			>
				Вкл
			</div>
			<q-spinner v-if="isToggling" class="toggle-spinner" size="18px"/>
		</div>
		<q-btn
			v-if="user.isEnabled === false"
			flat
			no-caps
			color="negative"
			icon="delete_outline"
			label="Удалить"
			:loading="isDeleting"
			:disable="isToggling || isRotatingKey"
			@click="deleteUser"
		/>
	</div>
	<q-banner v-if="statusError" class="bg-red-1 text-negative" role="alert">
		{{ statusError }}
	</q-banner>
	<q-banner v-if="deletionError" class="bg-red-1 text-negative" role="alert">
		{{ deletionError }}
	</q-banner>
	<div class="user-info">
		<div class="user-info-section">
			<img
				src="../../../public/svg/calendar.svg"
				alt=""
				width="20px"
				height="20px"
			>
			<span class="user-info-text">{{ formatDate(user.createdDate) }}</span>
			<img
				src="../../../public/svg/edit.svg"
				alt=""
				width="16px"
				height="16px"
				class="set-start-date"
			>
		</div>
		<div @click="updatePaymentDate" class="user-info-section-next-payment-date">
			<img
				src="../../../public/svg/payment.svg"
				alt=""
				width="20px"
				height="20px"
			>
			<span class="user-info-text">{{ formatDate(user.nextPaymentDate) }}</span>
			<q-icon class="skip-to-next-year" name="skip_next" size="24px"/>
		</div>
		<div class="user-info-section-secret-key">
			<img
				src="../../../public/svg/key.svg"
				alt=""
				width="20px"
				height="20px"
			>
			<span class="user-info-text" @click="copySecretKey(user)">{{ user.secretKey }}</span>
			<q-icon
				class="copy-secret-key-btn"
				name="content_copy"
				size="20px"
				@click="copySecretKey(user)"
			/>
			<q-icon
				class="copy-secret-key-btn"
				name="autorenew"
				size="20px"
				:class="{ rotating: isRotatingKey }"
				@click="rotateSecretKey"
			>
				<q-tooltip>Выдать новый ключ</q-tooltip>
			</q-icon>
		</div>
	</div>
    <TrafficSummary class="user-traffic" :summary="traffic?.total"/>
    <div v-if="onlineServers.length" class="connected-servers">Подключён к {{ onlineServers.join(", ") }}</div>
	<div v-for="server in servers" :key="server.id">
		<ProxyServerView
			style="margin-top: 16px"
			:server="server"
			:user="user"
            :traffic="traffic?.servers[server.id]"
            :config-traffic="traffic?.configs"
		/>
	</div>
</template>

<script lang="ts">
import TrafficSummary from "./TrafficSummary.vue";
import type {UserConnectionTraffic} from "../../models/ConnectionTraffic";
import ProxyServerView from "./ProxyServerView.vue";
import {ProxyServer} from "../../models/ProxyServer";
import {User} from "../../models/User";
import {PropType} from "vue";
import axios from "axios";
import {deleteDisabledUser, regenerateSecretKey, setUserEnabled} from "../../api/adminApi";
import {useStore} from "../../store";

export default {
	name: "UserView",

	components: {ProxyServerView, TrafficSummary},

	data: () => ({
		isToggling: false,
		statusError: "",
		isRotatingKey: false,
		isDeleting: false,
		deletionError: "",
	}),

	props: {
		user: {
			type: Object as PropType<User>,
			required: true
		},
        traffic: Object as PropType<UserConnectionTraffic>,
		servers: {
			type: Array as PropType<ProxyServer[]>,
			required: true
		}
	},

    computed: {
        onlineServers(): string[] {
            return this.servers
                .filter(server => this.traffic?.servers[server.id]?.online)
                .map(server => server.name || server.host);
        },
    },

	methods: {
		formatDate(date: Date | string): string {
			if (!date) return ""
			const d = new Date(date)
			if (isNaN(d.getTime())) return ""
			const day = String(d.getDate()).padStart(2, "0")
			const month = String(d.getMonth() + 1).padStart(2, "0")
			const year = d.getFullYear()
			return `${day}.${month}.${year}`
		},

		async setEnabled(value: boolean): Promise<void> {
			if (this.isToggling || this.isDeleting || this.isRotatingKey) return

			this.isToggling = true
			this.statusError = ""
			try {
				await setUserEnabled(this.user.id, value)
				this.user.isEnabled = value
			} catch (error) {
				const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined
				this.statusError = typeof message === "string" ? message : "Не удалось изменить доступ пользователя"
			} finally {
				this.isToggling = false
			}
		},

		async deleteUser(): Promise<void> {
			if (this.user.isEnabled !== false || this.isToggling || this.isDeleting || this.isRotatingKey) return
			if (!window.confirm(
				`Удалить пользователя «${this.user.name}» и все его конфигурации, включая учётные записи на серверах?`
			)) return

			this.isDeleting = true
			this.deletionError = ""
			try {
				await deleteDisabledUser(this.user.id)
				const store = useStore()
				store.users = store.users.filter(user => user.id !== this.user.id)
				store.invalidateUserConfigs(this.user.id)
			} catch (error) {
				const message = axios.isAxiosError(error) ? error.response?.data?.message : undefined
				this.deletionError = typeof message === "string" ? message : "Не удалось удалить пользователя"
			} finally {
				this.isDeleting = false
			}
		},

		updatePaymentDate() {
			console.log("заглушка")
		},

		async copySecretKey(user: User) {
			try {
				await navigator.clipboard.writeText(user.secretKey)
			} catch (error) {
				console.error("Не удалось скопировать секретный ключ", error)
			}
		},

		async rotateSecretKey(): Promise<void> {
			if (this.isRotatingKey || this.isDeleting || this.isToggling) return
			const confirmed = window.confirm(
				`Выдать пользователю «${this.user.name}» новый secret key?\n` +
				"Старый перестанет работать: и для скачивания конфигурации, и для control.ultunnel.ru."
			)
			if (!confirmed) return

			this.isRotatingKey = true
			try {
				const key = await regenerateSecretKey(this.user.id)
				if (key) {
					this.user.secretKey = key
				}
			} catch (error) {
				console.error("Не удалось выдать новый секретный ключ", error)
			} finally {
				this.isRotatingKey = false
			}
		},
	},
}
</script>

<style scoped>
.user-traffic {
    margin-top: 12px;
}

.connected-servers {
    color: #087647;
    font-size: 13px;
}

.set-start-date {
	display: none;
}

.skip-to-next-year {
	display: none;
}

.user-info-text {
	font-size: 16px;
	color: #757575;
}

.user-info-section {
	cursor: pointer;
	display: flex;
	flex-direction: row;
	gap: 8px;
	width: 200px;
}

.user-info-section:hover .user-info-text {
	color: #303030;
}

.user-info-section:hover .set-start-date {
	display: unset;
}

.user-info-section-secret-key {
	display: flex;
	flex-direction: row;
	align-items: center;
	gap: 8px;
	cursor: pointer;
}

.user-info-section-secret-key:hover .user-info-text {
	color: #303030;
}

.user-info-section-secret-key:hover .copy-secret-key-btn {
	display: unset;
}

.user-info-section-next-payment-date {
	display: flex;
	flex-direction: row;
	gap: 8px;
	width: 200px;
	cursor: pointer;
}

.user-info-section-next-payment-date:hover .user-info-text {
	color: #303030;
}

.user-info-section-next-payment-date:hover .skip-to-next-year {
	display: unset;
}

.copy-secret-key-btn {
	display: none;
	cursor: pointer;
}

.copy-secret-key-btn.rotating {
	display: unset;
	animation: secret-key-spin 1s linear infinite;
}

@keyframes secret-key-spin {
	to { transform: rotate(360deg); }
}

.user-info {
	height: 32px;
	gap: 16px;
	opacity: 1;
	display: flex;
	flex-direction: row;
	align-items: center;
}

.user {
	display: flex;
	justify-content: space-between;
}

.title {
	font-weight: 700;
	line-height: 63px;
	letter-spacing: 0;
	text-align: left;
	text-underline-position: from-font;
	text-decoration-skip-ink: none;
	font-size: 58px;
	user-select: none;
}

.toggle-container {
	display: flex;
	background: #f4f4f4;
	padding: 6px;
	border-radius: 12px;
	user-select: none;
	gap: 5px;
	height: fit-content;
	position: relative;
}

.toggle-container.loading .toggle-option {
	pointer-events: none;
	opacity: 0.55;
}

.toggle-option {
	cursor: pointer;
	flex: 1;
	text-align: center;
	padding: 8px 12px;
	font-size: 16px;
	color: #999;
	border-radius: 10px;
	transition: all 0.3s ease-in-out;
	height: fit-content;
}

.toggle-option.active {
	background: #222;
	color: #fff;
}

.toggle-spinner {
	position: absolute;
	left: 50%;
	top: 50%;
	transform: translate(-50%, -50%);
}
</style>
