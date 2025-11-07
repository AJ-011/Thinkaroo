const baseUrl =
  (process.env.EXPO_PUBLIC_API_BASE_URL as string | undefined) ??
  'http://192.168.1.69:3000';

export const API_BASE_URL = baseUrl.replace(/\/$/, '');

export const CHAT_ENDPOINT = `${API_BASE_URL}/api/chat`;
export const STORIES_ENDPOINT = `${API_BASE_URL}/api/stories`;
export const SESSIONS_ENDPOINT = `${API_BASE_URL}/api/sessions`;
