export function safeReturnTo(value: unknown, fallback = '/app/welcome'): string {
 return typeof value === 'string' && /^\/app(?:\/|$)/.test(value) && !/[\\\r\n]/.test(value) ? value : fallback;
}
