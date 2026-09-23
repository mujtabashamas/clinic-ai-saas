"use client";

import { useCallback, useEffect, useState } from "react";

type ApiState<T> = {
  data: T | null;
  error: string | null;
  loading: boolean;
};

async function fetchApiResource<T>(endpoint: string): Promise<ApiState<T>> {
  try {
    const response = await fetch(endpoint, { cache: "no-store" });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      const message = payload && typeof payload === "object" && "error" in payload
        ? String(payload.error)
        : `Request failed (${response.status})`;
      throw new Error(message);
    }
    return { data: payload as T, error: null, loading: false };
  } catch (error) {
    return { data: null, error: error instanceof Error ? error.message : "Unable to load this page.", loading: false };
  }
}

export function useApiResource<T>(endpoint: string | null) {
  const [state, setState] = useState<ApiState<T>>({ data: null, error: null, loading: true });

  const refresh = useCallback(async () => {
    if (!endpoint) { setState({ data: null, error: null, loading: false }); return; }
    setState((current) => ({ ...current, error: null, loading: true }));
    try {
      const response = await fetch(endpoint, { cache: "no-store" });
      const payload = await response.json().catch(() => null);
      if (!response.ok) {
        const message = payload && typeof payload === "object" && "error" in payload
          ? String(payload.error)
          : `Request failed (${response.status})`;
        throw new Error(message);
      }
      setState({ data: payload as T, error: null, loading: false });
    } catch (error) {
      setState({ data: null, error: error instanceof Error ? error.message : "Unable to load this page.", loading: false });
    }
  }, [endpoint]);

  useEffect(() => {
    if (!endpoint) return;
    let active = true;
    void fetchApiResource<T>(endpoint).then((next) => { if (active) setState(next); });
    return () => { active = false; };
  }, [endpoint]);
  return { ...state, refresh };
}

export async function submitApi<T>(endpoint: string, options: RequestInit): Promise<T> {
  const response = await fetch(endpoint, options);
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const message = payload && typeof payload === "object" && "error" in payload
      ? String(payload.error)
      : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return payload as T;
}
