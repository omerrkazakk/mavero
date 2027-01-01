import { useQuery, type UseQueryOptions } from "@tanstack/react-query";

export class ApiError extends Error {
	constructor(
		public status: number,
		message: string,
	) {
		super(message);
	}
}

export async function api<T = unknown>(
	path: string,
	options: { method?: string; body?: unknown; raw?: Blob } = {},
): Promise<T> {
	const method = options.method ?? (options.body || options.raw ? "POST" : "GET");
	let response: Response;
	try {
		response = await fetch(`/api${path}`, {
			method,
			headers: {
				...(method === "GET" ? {} : { "X-Mavero": "1" }),
				...(options.body ? { "Content-Type": "application/json" } : {}),
			},
			body: options.raw ?? (options.body ? JSON.stringify(options.body) : undefined),
			signal: AbortSignal.timeout(options.raw ? 60_000 : 20_000),
		});
	} catch {
		throw new ApiError(0, "Sunucuya ulaşılamadı. Mavero'nun çalıştığını kontrol edip tekrar deneyin.");
	}
	const data = await response.json().catch(() => null);
	if (!response.ok)
		throw new ApiError(
			response.status,
			data?.detail ?? "Sunucu yanıt vermedi. Biraz sonra tekrar deneyin.",
		);
	return data as T;
}

/** GET sorgusu; anahtar yolun kendisidir, böylece şube değişince veri karışmaz. */
export function useApi<T>(
	path: string | null,
	options: Omit<UseQueryOptions<T, ApiError>, "queryKey" | "queryFn"> = {},
) {
	return useQuery<T, ApiError>({
		queryKey: path ? path.split("/").filter(Boolean) : ["off"],
		queryFn: () => api<T>(path as string),
		enabled: path !== null,
		...options,
	});
}
