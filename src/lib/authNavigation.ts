export function safeReturnTo(value: unknown, fallback = '/app'): string {
 if(typeof value==='string'&&/^\/app\/welcome\/?(?:[?#]|$)/.test(value))return '/app';
 return typeof value === 'string' && /^\/app(?:\/?(?:[?#]|$)|\/(?:identify(?:\/batch)?|collection(?:\/[^/?#]+)?|listings|sell|orders|reports|settings|tools(?:\/[^/?#]+)?|transfer)\/?(?:[?#]|$))/.test(value) && !/[\\\r\n]/.test(value) ? value : fallback;
}
