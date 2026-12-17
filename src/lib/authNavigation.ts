export function safeReturnTo(value: unknown, fallback = '/app'): string {
 if(typeof value==='string'&&/^\/app\/welcome\/?(?:[?#]|$)/.test(value))return '/app';
 return typeof value === 'string' && /^\/app(?:\/|$)/.test(value) && !/[\\\r\n]/.test(value) ? value : fallback;
}
