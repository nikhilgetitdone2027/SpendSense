// Owner: Member 5
import { request } from './http.js';

export const ask = (question) => request('/ask', { method: 'POST', body: { question } });
