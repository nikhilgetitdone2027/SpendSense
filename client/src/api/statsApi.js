// Owner: Member 2
import { request } from './http.js';

export const getStats = ({ department = '', month = '' } = {}) => {
  const q = new URLSearchParams();
  if (department) q.set('department', department);
  if (month) q.set('month', month);
  return request(`/stats?${q}`);
};

export const getCfoSummary = (month) => request('/summary', { method: 'POST', body: { month } });
