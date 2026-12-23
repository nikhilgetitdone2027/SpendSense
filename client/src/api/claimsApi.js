// Owner: Member 3
import { request } from './http.js';

export const getClaims = (params = {}) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== '' && v !== false && v != null) q.set(k, String(v));
  });
  return request(`/claims?${q}`);
};

export const getClaim = (id) => request(`/claims/${id}`);
