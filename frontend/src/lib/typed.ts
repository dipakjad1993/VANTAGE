import { getJson } from './http';
import type { PathResponse } from '../types/api';

export type ProviderProbesPayload = PathResponse<'/api/v1/enterprise/provider-probes', 'get'>;
export type AuditLogPayload = PathResponse<'/api/v1/enterprise/audit-log', 'get'>;

export const getMeta = () => getJson<any>('/meta');
