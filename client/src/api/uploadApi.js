// Owner: Member 1
import { request } from './http.js';

export const uploadCsv = (csv) => request('/upload', { method: 'POST', body: { csv } });
export const loadSample = () => request('/upload/sample', { method: 'POST' });
export const getOverview = () => request('/overview');
export const getCategories = () => request('/categories');
export const getUncategorised = () => request('/categorise/pending');
export const runAutoCategorise = () => request('/categorise', { method: 'POST' });
export const setCategory = (claimId, category) => request(`/claims/${claimId}/category`, { method: 'POST', body: { category } });
