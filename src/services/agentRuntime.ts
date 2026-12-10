import { apiRequest } from './api';
import type { BaseLayer, DataUseView } from '../types/agentRuntime';

/** Read-only routes of /api/v1/agent (builder accounts; candidates get 403). */
export const agentRuntimeApi = {
  /** The Builder base rules (L0) with their version and SHA-256. */
  baseLayer: () => apiRequest<BaseLayer>('/agent/base-layer'),
  /** The provider data-use gate as the operator set it (paid-tier attestation, consent classes). */
  dataUse: () => apiRequest<DataUseView>('/agent/data-use'),
};
