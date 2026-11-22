<template>
	<q-dialog :model-value="modelValue" @update:model-value="$emit('update:modelValue', $event)" :persistent="isUploading">
		<q-card class="app-releases-card">
			<q-icon
				name="close"
				class="close-new-user-modal"
				@click="close"
			/>
			<div class="new-user-header">Приложения</div>

			<q-tabs
				v-model="activePlatform"
				dense
				no-caps
				active-color="dark"
				indicator-color="dark"
				align="left"
				:breakpoint="0"
				class="platform-tabs"
			>
				<q-tab
					v-for="platform in platforms"
					:key="platform.platform"
					:name="platform.platform"
					:label="platform.platformTitle"
				/>
			</q-tabs>

			<div v-if="isLoading" class="releases-placeholder">
				<q-spinner size="24px"/>
				Загрузка…
			</div>

			<template v-else-if="currentPlatform">
				<div class="platform-address">
					<q-icon size="18px" name="link"/>
					<a :href="currentPlatform.downloadUrl" target="_blank" rel="noopener">{{ currentPlatform.downloadUrl }}</a>
					<span class="address-hint">— отдаёт текущую сборку</span>
				</div>
				<div class="platform-address">
					<q-icon size="18px" name="update"/>
					<code>{{ currentPlatform.downloadUrl }}/version</code>
					<span class="address-hint">— текущая версия строкой, для проверки обновления</span>
				</div>

				<!-- Загрузка новой сборки -->
				<div class="upload-form">
					<div class="upload-form-header">Загрузить сборку {{ currentPlatform.platformTitle }}</div>
					<div class="new-user-inputs">
						<div class="input-new-user-container">
							<span class="label-for-new-user-creation">Файл</span>
							<q-file
								dense
								outlined
								v-model="file"
								:disable="isUploading"
								:accept="acceptedExtensions"
								label="Выберите файл"
							>
								<template v-slot:prepend>
									<q-icon name="attach_file"/>
								</template>
							</q-file>
							<small v-if="file">{{ formatSize(file.size) }}</small>
						</div>

						<div class="upload-row">
							<div class="input-new-user-container">
								<span class="label-for-new-user-creation">Версия</span>
								<q-input dense outlined v-model="version" placeholder="1.4.2" :disable="isUploading"/>
							</div>
							<div class="input-new-user-container">
								<span class="label-for-new-user-creation">Код сборки</span>
								<q-input
									dense
									outlined
									v-model="versionCode"
									type="number"
									min="0"
									placeholder="необязательно"
									:disable="isUploading"
								/>
							</div>
						</div>

						<div class="input-new-user-container">
							<span class="label-for-new-user-creation">Что изменилось</span>
							<q-input
								dense
								outlined
								type="textarea"
								autogrow
								v-model="releaseNotes"
								placeholder="Показывается приложению при проверке обновления"
								:disable="isUploading"
							/>
						</div>

						<q-toggle v-model="publish" label="Опубликовать сразу" :disable="isUploading"/>
						<q-toggle v-model="mandatory" label="Обязательное обновление" :disable="isUploading"/>
					</div>

					<q-linear-progress
						v-if="isUploading"
						:value="uploadProgress / 100"
						size="6px"
						color="dark"
						class="upload-progress"
					/>
					<div v-if="isUploading" class="address-hint">Отправлено {{ uploadProgress }}%</div>

					<div v-if="uploadError" class="bulk-error" role="alert">{{ uploadError }}</div>

					<q-btn
						class="new-user-modal-create-btn"
						label="Загрузить"
						:loading="isUploading"
						:disable="!file || !version.trim()"
						@click="upload"
					/>
				</div>

				<!-- История сборок -->
				<div class="releases-header">Загруженные сборки</div>
				<div v-if="currentPlatform.releases.length === 0" class="manager-empty">
					Сборок пока нет
				</div>
				<div v-else class="releases-list">
					<div
						v-for="release in currentPlatform.releases"
						:key="release.id"
						class="release-item"
						:class="{'release-item-latest': release.isLatest}"
					>
						<div class="release-main">
							<div class="release-title">
								<strong>{{ release.version }}</strong>
								<q-badge v-if="release.isLatest" color="dark" label="текущая"/>
								<q-badge v-if="release.mandatory" color="negative" label="обязательная"/>
								<span v-if="release.versionCode != null" class="address-hint">код {{ release.versionCode }}</span>
							</div>
							<div class="release-meta">
								{{ release.fileName }} · {{ formatSize(release.sizeBytes) }} ·
								{{ formatDate(release.uploadedAt) }}
								<template v-if="release.uploadedBy"> · {{ release.uploadedBy }}</template>
								· скачиваний: {{ release.downloads }}
							</div>
							<div v-if="release.releaseNotes" class="release-notes">{{ release.releaseNotes }}</div>
							<div class="release-hash" :title="release.sha256">sha256: {{ release.sha256.slice(0, 16) }}…</div>
						</div>
						<div class="release-actions">
							<q-btn
								flat
								round
								dense
								icon="download"
								:href="release.downloadUrl"
								target="_blank"
								aria-label="Скачать сборку"
							>
								<q-tooltip>Скачать</q-tooltip>
							</q-btn>
							<q-btn
								v-if="!release.isLatest"
								flat
								round
								dense
								icon="publish"
								:loading="publishingId === release.id"
								:disable="busy"
								@click="publishRelease(release)"
							>
								<q-tooltip>Сделать текущей</q-tooltip>
							</q-btn>
							<q-btn
								flat
								round
								dense
								icon="delete_outline"
								color="negative"
								:loading="deletingId === release.id"
								:disable="busy"
								@click="removeRelease(release)"
							>
								<q-tooltip>Удалить</q-tooltip>
							</q-btn>
						</div>
					</div>
				</div>

				<div v-if="listError" class="bulk-error" role="alert">{{ listError }}</div>
			</template>
		</q-card>
	</q-dialog>
</template>

<script lang="ts">
import axios from "axios";
import {
	AppPlatformReleases,
	AppRelease,
	deleteAppRelease,
	fetchAppReleases,
	publishAppRelease,
	uploadAppRelease,
} from "../../api/adminApi";

/**
 * Загрузка приложений для Windows, macOS, Android и расширения Chrome.
 *
 * Адреса остаются прежними: опубликованную сборку отдаёт win/mac/apk/chrome
 * .ultunnel.ru, а приложение спрашивает версию у того же адреса с /version.
 * Здесь только решается, какая сборка считается текущей.
 */
export default {
	name: "AppReleasesDialog",

	props: {
		modelValue: {type: Boolean, default: false},
	},

	emits: ["update:modelValue"],

	data: () => ({
		platforms: [] as AppPlatformReleases[],
		activePlatform: "",
		isLoading: false,
		listError: "",

		file: null as File | null,
		version: "",
		versionCode: "",
		releaseNotes: "",
		mandatory: false,
		publish: true,
		isUploading: false,
		uploadProgress: 0,
		uploadError: "",

		publishingId: null as number | null,
		deletingId: null as number | null,
	}),

	computed: {
		currentPlatform(): AppPlatformReleases | null {
			return this.platforms.find(it => it.platform === this.activePlatform) ?? this.platforms[0] ?? null
		},

		acceptedExtensions(): string {
			const extensions = this.currentPlatform?.suggestedExtensions ?? []
			return extensions.map(extension => `.${extension}`).join(",")
		},

		busy(): boolean {
			return this.isUploading || this.publishingId !== null || this.deletingId !== null
		},
	},

	watch: {
		modelValue(opened: boolean) {
			if (opened) this.load()
		},
	},

	methods: {
		close() {
			if (this.isUploading) return
			this.$emit("update:modelValue", false)
		},

		async load() {
			this.isLoading = this.platforms.length === 0
			this.listError = ""
			try {
				this.platforms = await fetchAppReleases()
				if (!this.platforms.some(it => it.platform === this.activePlatform)) {
					this.activePlatform = this.platforms[0]?.platform ?? ""
				}
			} catch (error) {
				this.listError = this.describe(error)
			} finally {
				this.isLoading = false
			}
		},

		async upload() {
			const platform = this.currentPlatform
			if (!platform || !this.file || !this.version.trim() || this.isUploading) return

			this.isUploading = true
			this.uploadProgress = 0
			this.uploadError = ""
			try {
				await uploadAppRelease({
					platform: platform.platform,
					version: this.version.trim(),
					versionCode: this.versionCode.trim() ? Number(this.versionCode) : null,
					releaseNotes: this.releaseNotes.trim() || null,
					mandatory: this.mandatory,
					publish: this.publish,
					file: this.file,
				}, percent => {
					this.uploadProgress = percent
				})
				this.resetForm()
				await this.load()
			} catch (error) {
				this.uploadError = this.describe(error)
			} finally {
				this.isUploading = false
			}
		},

		async publishRelease(release: AppRelease) {
			if (this.busy) return
			this.publishingId = release.id
			this.listError = ""
			try {
				await publishAppRelease(release.id)
				await this.load()
			} catch (error) {
				this.listError = this.describe(error)
			} finally {
				this.publishingId = null
			}
		},

		async removeRelease(release: AppRelease) {
			if (this.busy) return
			const warning = release.isLatest
				? `Удалить ${release.version}? Это текущая сборка — её место займёт предыдущая, а если других нет, адрес начнёт отдавать 404.`
				: `Удалить ${release.version}? Файл будет стёрт с диска.`
			if (!window.confirm(warning)) return

			this.deletingId = release.id
			this.listError = ""
			try {
				await deleteAppRelease(release.id)
				await this.load()
			} catch (error) {
				this.listError = this.describe(error)
			} finally {
				this.deletingId = null
			}
		},

		resetForm() {
			this.file = null
			this.version = ""
			this.versionCode = ""
			this.releaseNotes = ""
			this.mandatory = false
			this.publish = true
			this.uploadProgress = 0
		},

		formatSize(bytes: number): string {
			if (!bytes) return "0 Б"
			const units = ["Б", "КБ", "МБ", "ГБ"]
			const power = Math.min(units.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)))
			const value = bytes / Math.pow(1024, power)
			return `${power === 0 ? value : value.toFixed(1)} ${units[power]}`
		},

		formatDate(value: string): string {
			const date = new Date(value)
			return Number.isNaN(date.getTime()) ? value : date.toLocaleString("ru-RU")
		},

		describe(error: unknown): string {
			return axios.isAxiosError(error)
				? String(error.response?.data?.message || error.message)
				: String(error)
		},
	},
}
</script>

<style scoped>
.app-releases-card {
	position: relative;
	padding: 24px;
	border-radius: 8px;
	width: min(680px, 92vw);
	max-height: 85vh;
	overflow-y: auto;
}

.new-user-header {
	font-size: 24px;
	margin-bottom: 16px;
	margin-right: 16px;
	font-weight: bold;
}

.close-new-user-modal {
	font-size: 24px;
	position: absolute;
	right: 12px;
	top: 12px;
	color: #757575;
	cursor: pointer;
	z-index: 1;
}

.close-new-user-modal:hover {
	color: black;
}

.platform-tabs {
	border-bottom: 1px solid #e0e0e0;
	margin-bottom: 16px;
}

.platform-address {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 6px;
	font-size: 14px;
	color: #555;
	margin-bottom: 4px;
}

.platform-address code {
	background: #f2f2f2;
	border-radius: 4px;
	padding: 1px 6px;
}

.address-hint {
	color: #8a8a8a;
	font-size: 13px;
}

.upload-form {
	border: 1px solid #e0e0e0;
	border-radius: 8px;
	padding: 16px;
	margin: 16px 0 24px;
}

.upload-form-header {
	font-size: 16px;
	font-weight: 600;
	margin-bottom: 16px;
}

.upload-row {
	display: flex;
	gap: 16px;
}

.upload-row > * {
	flex: 1;
}

.new-user-inputs {
	display: flex;
	flex-direction: column;
	gap: 16px;
}

.input-new-user-container {
	display: flex;
	flex-direction: column;
	gap: 4px;
}

.label-for-new-user-creation {
	font-size: 16px;
}

.upload-progress {
	margin-top: 16px;
	border-radius: 4px;
}

.new-user-modal-create-btn {
	color: white;
	background-color: #2c2c2c;
	width: 100%;
	border-radius: 8px;
	margin-top: 16px;
}

.releases-header {
	font-size: 16px;
	font-weight: 600;
	margin-bottom: 12px;
}

.releases-list {
	display: flex;
	flex-direction: column;
	gap: 8px;
}

.release-item {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 12px;
	border: 1px solid #e8e8e8;
	border-radius: 8px;
	padding: 12px;
}

.release-item-latest {
	border-color: #2c2c2c;
}

.release-main {
	display: flex;
	flex-direction: column;
	gap: 4px;
	min-width: 0;
}

.release-title {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8px;
	font-size: 16px;
}

.release-meta {
	font-size: 13px;
	color: #777;
	word-break: break-word;
}

.release-notes {
	font-size: 14px;
	color: #555;
	white-space: pre-wrap;
}

.release-hash {
	font-size: 12px;
	color: #9a9a9a;
}

.release-actions {
	display: flex;
	align-items: center;
	flex-shrink: 0;
}

.releases-placeholder,
.manager-empty {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 8px;
	padding: 32px 0;
	color: #8a8a8a;
}

.bulk-error {
	font-size: 14px;
	color: #c62828;
	margin-top: 8px;
}
</style>
