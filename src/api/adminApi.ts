import axios from "axios";

interface ApiAttempt {
	method: "delete" | "post" | "put" | "patch";
	url: string;
	data?: unknown;
}

async function requestFirstSupported(attempts: ApiAttempt[]): Promise<void> {
	let lastError: unknown = null;

	for (const attempt of attempts) {
		try {
			await axios.request({
				method: attempt.method,
				url: attempt.url,
				data: attempt.data,
			});
			return;
		} catch (error: any) {
			lastError = error;
			const status = error?.response?.status;

			// Different deployed backend revisions used slightly different CRUD routes.
			// Only fall through when the route/method itself is unavailable.
			if (status !== 404 && status !== 405) {
				throw error;
			}
		}
	}

	throw lastError ?? new Error("API route is not available");
}

export async function setUserEnabled(userId: number, isEnabled: boolean): Promise<void> {
	const data = {userId, isEnabled};

	await requestFirstSupported([
		{method: "post", url: "/api/v1/set-user-enabled", data},
		{method: "post", url: `/api/v1/set-user-enabled/${userId}`, data: {isEnabled}},
		{method: "post", url: `/api/v1/set-user-enabled/${userId}/${isEnabled}`},
		{method: "patch", url: `/api/v1/users/${userId}`, data: {isEnabled}},
		{method: "put", url: `/api/v1/update-user/${userId}`, data: {isEnabled}},
		{method: "post", url: "/api/v1/change-user-status", data},
	]);
}

export async function deleteDisabledUser(userId: number): Promise<void> {
	const response = await axios.delete(`/api/v1/delete-user/${userId}`);
	if (response.status !== 204) throw new Error("Сервер не подтвердил удаление пользователя");
}

export async function deleteServer(serverId: number): Promise<void> {
	await requestFirstSupported([
		{method: "delete", url: `/api/v1/delete-server/${serverId}`},
		{method: "post", url: `/api/v1/delete-server/${serverId}`},
		{method: "delete", url: `/api/v1/server/${serverId}`},
		{method: "delete", url: `/api/v1/servers/${serverId}`},
	]);
}

export async function deleteProtocol(serverId: number, proxyId: number): Promise<void> {
	await requestFirstSupported([
		{method: "delete", url: `/api/v1/delete-proxy/${proxyId}`},
		{method: "post", url: `/api/v1/delete-proxy/${proxyId}`},
		{method: "delete", url: `/api/v1/delete-proxy-from/${serverId}/${proxyId}`},
		{method: "delete", url: `/api/v1/servers/${serverId}/proxies/${proxyId}`},
	]);
}

export async function deleteProtocolFromUser(
	userId: number,
	proxyServerId: number,
	type: string,
	userProxyId?: number,
): Promise<void> {
	const data = {
		userId,
		proxyServerId,
		type,
		...(userProxyId != null ? {userProxyId} : {}),
	};

	const attempts: ApiAttempt[] = [{method: "delete", url: "/api/v1/delete-proxy-from-user", data}];

	if (userProxyId != null) {
		attempts.push(
			{method: "delete", url: `/api/v1/delete-user-proxy/${userProxyId}`},
			{method: "delete", url: `/api/v1/user-proxies/${userProxyId}`},
		);
	}

	attempts.push(
		{method: "post", url: "/api/v1/delete-proxy-from-user", data},
		{method: "delete", url: `/api/v1/delete-proxy-from-user/${userId}/${proxyServerId}/${encodeURIComponent(type)}`},
		{method: "post", url: "/api/v1/remove-proxy-from-user", data},
		{method: "delete", url: "/api/v1/remove-proxy-from-user", data},
	);

	await requestFirstSupported(attempts);
}

/**
 * Issues the user a new secret key. The same key authenticates the configuration
 * download and control.ultunnel.ru, so every device of that user has to be given
 * the new one.
 */
export async function regenerateSecretKey(userId: number): Promise<string> {
	const {data} = await axios.post(`/api/v1/regenerate-secret-key/${userId}`);
	return String(data?.secretKey ?? "");
}

export interface ServerIpChangeResult {
	serverId: number | null;
	previousAddress: string | null;
	currentAddress: string;
	serverIp: string | null;
	updatedProtocols: number;
	updatedConfigs: number;
	affectedUsers: number;
}

/**
 * Moves the server to another IP. The backend rewrites that address in every link,
 * sing-box config and tunnel config already issued to users, so nothing has to be
 * re-created by hand. An empty serverIp puts the server's host back into the links.
 */
export async function changeServerIp(serverId: number, serverIp: string | null): Promise<ServerIpChangeResult> {
	const {data} = await axios.post<ServerIpChangeResult>("/api/v1/change-server-ip", {serverId, serverIp});
	return data;
}

/* ------------------------------------------------------- приложения -------- */

export interface AppRelease {
	id: number;
	platform: string;
	platformTitle: string;
	version: string;
	versionCode: number | null;
	fileName: string;
	contentType: string;
	sizeBytes: number;
	sha256: string;
	releaseNotes: string | null;
	mandatory: boolean;
	isLatest: boolean;
	uploadedAt: string;
	uploadedBy: string | null;
	downloads: number;
	downloadUrl: string;
}

export interface AppPlatformReleases {
	platform: string;
	platformTitle: string;
	downloadUrl: string;
	suggestedExtensions: string[];
	latest: AppRelease | null;
	releases: AppRelease[];
}

export interface AppUploadRequest {
	platform: string;
	version: string;
	versionCode?: number | null;
	releaseNotes?: string | null;
	mandatory?: boolean;
	publish?: boolean;
	file: File;
}

/** Все платформы с опубликованной сборкой и историей загрузок. */
export async function fetchAppReleases(): Promise<AppPlatformReleases[]> {
	const {data} = await axios.get<AppPlatformReleases[]>("/api/v1/apps");
	return Array.isArray(data) ? data : [];
}

/**
 * Загружает сборку. onProgress получает процент отправленного: установщик
 * весит сотни мегабайт, и без прогресса загрузка выглядит как зависание.
 */
export async function uploadAppRelease(
	request: AppUploadRequest,
	onProgress?: (percent: number) => void,
): Promise<AppRelease> {
	const form = new FormData();
	form.append("platform", request.platform);
	form.append("version", request.version);
	form.append("file", request.file);
	if (request.versionCode != null) form.append("versionCode", String(request.versionCode));
	if (request.releaseNotes) form.append("releaseNotes", request.releaseNotes);
	form.append("mandatory", String(request.mandatory === true));
	form.append("publish", String(request.publish !== false));

	const {data} = await axios.post<AppRelease>("/api/v1/apps/upload", form, {
		onUploadProgress: event => {
			if (!onProgress) return;
			const total = event.total ?? request.file.size;
			if (total > 0) onProgress(Math.min(100, Math.round((event.loaded * 100) / total)));
		},
	});
	return data;
}

/** Делает уже загруженную сборку текущей — ей же и откатываются назад. */
export async function publishAppRelease(releaseId: number): Promise<AppRelease> {
	const {data} = await axios.post<AppRelease>(`/api/v1/apps/${releaseId}/publish`);
	return data;
}

export async function editAppRelease(
	releaseId: number,
	changes: {releaseNotes?: string | null; mandatory?: boolean},
): Promise<AppRelease> {
	const {data} = await axios.post<AppRelease>(`/api/v1/apps/${releaseId}`, changes);
	return data;
}

export async function deleteAppRelease(releaseId: number): Promise<void> {
	await axios.delete(`/api/v1/apps/${releaseId}`);
}
