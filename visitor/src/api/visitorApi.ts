import { apiFetch } from './client';
import type {
  ApiAccessibilityFeature,
  ApiVisitorNavigationRequest,
  ApiVisitorNavigationResponse,
  ApiVisitorPlace,
  ApiVisitorSummary,
} from './types';

export const visitorApi = {
  getSummary: (signal?: AbortSignal) =>
    apiFetch<ApiVisitorSummary>('/visitor/summary', { signal }),
  listPlaces: (signal?: AbortSignal) =>
    apiFetch<ApiVisitorPlace[]>('/visitor/places', { signal }),
  listAccessibility: (signal?: AbortSignal) =>
    apiFetch<ApiAccessibilityFeature[]>('/visitor/accessibility', { signal }),
  navigate: (payload: ApiVisitorNavigationRequest, signal?: AbortSignal) =>
    apiFetch<ApiVisitorNavigationResponse>('/visitor/navigation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal,
    }),
};

