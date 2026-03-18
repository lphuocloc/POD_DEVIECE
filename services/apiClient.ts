import Constants from 'expo-constants';
import { Platform } from 'react-native';

type RequestMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

type RequestOptions = {
    headers?: Record<string, string>;
    body?: unknown;
};

type ApiClientConfig = {
    baseUrl: string;
    defaultHeaders?: Record<string, string>;
    timeoutMs?: number;
};

function resolveApiBaseUrl() {
    const envBaseUrl = process.env.EXPO_PUBLIC_API_BASE_URL;
    if (envBaseUrl && envBaseUrl.trim().length > 0) {
        return envBaseUrl;
    }

    if (Platform.OS === 'web') {
        return 'http://localhost:3000/api/';
    }

    const hostUri = Constants.expoConfig?.hostUri ?? Constants.manifest2?.extra?.expoClient?.hostUri;
    const host = typeof hostUri === 'string' ? hostUri.split(':')[0] : null;

    if (host) {
        return `http://${host}:3000/api/`;
    }

    return 'http://localhost:3000/api/';
}

function buildUrl(baseUrl: string, path: string) {
    if (path.startsWith('http://') || path.startsWith('https://')) {
        return path;
    }

    const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;

    return `${normalizedBase}${normalizedPath}`;
}

export function createApiClient(config: ApiClientConfig) {
    const baseUrl = config.baseUrl;
    const timeoutMs = config.timeoutMs ?? 10000;
    const defaultHeaders = config.defaultHeaders ?? {
        'Content-Type': 'application/json',
    };

    async function request<T>(method: RequestMethod, path: string, options: RequestOptions = {}) {
        const url = buildUrl(baseUrl, path);
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);

        const response = await fetch(url, {
            method,
            headers: {
                ...defaultHeaders,
                ...options.headers,
            },
            body: options.body != null ? JSON.stringify(options.body) : undefined,
            signal: controller.signal,
        }).finally(() => {
            clearTimeout(timeout);
        });

        const contentType = response.headers.get('content-type') ?? '';
        const isJson = contentType.includes('application/json');
        const data = isJson ? await response.json() : await response.text();

        if (!response.ok) {
            throw new Error(
                `Request failed (${response.status} ${response.statusText}): ${typeof data === 'string' ? data : JSON.stringify(data)
                }`
            );
        }

        return data as T;
    }

    return {
        baseUrl,
        request,
        get: <T>(path: string, headers?: Record<string, string>) =>
            request<T>('GET', path, { headers }),
        post: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
            request<T>('POST', path, { body, headers }),
        put: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
            request<T>('PUT', path, { body, headers }),
        patch: <T>(path: string, body?: unknown, headers?: Record<string, string>) =>
            request<T>('PATCH', path, { body, headers }),
        delete: <T>(path: string, headers?: Record<string, string>) =>
            request<T>('DELETE', path, { headers }),
    };
}

export const API_BASE_URL = resolveApiBaseUrl();

export const apiClient = createApiClient({
    baseUrl: API_BASE_URL,
    timeoutMs: 10000,
});

// Alias kept to match requested naming.
export const apiCClient = apiClient;

