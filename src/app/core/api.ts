const isLocalDevelopment = typeof window === 'undefined' ||
	window.location.hostname === 'localhost' ||
	window.location.hostname === '127.0.0.1';
const localApiHost = typeof window === 'undefined' ? 'localhost' : window.location.hostname;

export const API_URL = isLocalDevelopment ? `http://${localApiHost}:8080/api` : '/api';