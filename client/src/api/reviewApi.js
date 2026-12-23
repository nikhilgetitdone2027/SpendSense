// Owner: Member 4
import { request } from './http.js';

export const getReview = (status = '') => request(`/review${status ? `?status=${status}` : ''}`);
export const decide = (claimId, status, comment) => request(`/review/${claimId}`, { method: 'POST', body: { status, comment } });
