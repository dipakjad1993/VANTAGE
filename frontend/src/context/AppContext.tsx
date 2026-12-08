import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { APP, DEFAULT_BRAND_KEY } from '../config/app';
import { getJson } from '../lib/http';
import { getMeta } from '../lib/typed';

export interface BrandSummary {
  id: number;
  name: string;
  domain: string;
  kg_mid?: string | null;
  wikidata_id?: string | null;
  created_at?: string;
}

export interface AppMeta {
  name: string;
  version: string;
  features_count: number;
  extended_count: number;
  enterprise_sections: number;
  routers: number;
  p0_2026: string[];
  search_chain?: string;
  status?: string;
  rule?: string;
}

export type MetaStatus = 'loading' | 'live' | 'unavailable';

interface Toast {
  id: number;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AppContextValue {
  meta: AppMeta;
  metaStatus: MetaStatus;
  brands: BrandSummary[];
  brandsLoading: boolean;
  selectedBrand: BrandSummary | null;
  selectedBrandId: number | null;
  selectBrand: (id: number | null) => void;
  refreshBrands: () => Promise<BrandSummary[]>;
  notify: (message: string, type?: Toast['type']) => void;
  toasts: Toast[];
  dismissToast: (id: number) => void;
}

const FALLBACK_META: AppMeta = {
  name: APP.fullName,
  version: APP.version,
  features_count: APP.coreModules,
  extended_count: APP.extendedModules,
  enterprise_sections: APP.sections,
  routers: APP.routers,
  p0_2026: [],
  search_chain: undefined,
  status: 'unavailable',
  rule: APP.rule,
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [meta, setMeta] = useState<AppMeta>(FALLBACK_META);
  const [metaStatus, setMetaStatus] = useState<MetaStatus>('loading');
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [brandsLoading, setBrandsLoading] = useState(true);
  const [selectedBrandId, setSelectedBrandId] = useState<number | null>(() => {
    try {
      const raw = window.localStorage.getItem(DEFAULT_BRAND_KEY);
      return raw ? Number(raw) : null;
    } catch {
      return null;
    }
  });
  const [toasts, setToasts] = useState<Toast[]>([]);

  useEffect(() => {
    let live = true;
    getMeta().then((m: any) => {
      if (!live) return;
      if (m && m.version) {
        setMeta(m as AppMeta);
        setMetaStatus('live');
      } else {
        setMetaStatus('unavailable');
      }
    });
    return () => {
      live = false;
    };
  }, []);

  const refreshBrands = useCallback(async (): Promise<BrandSummary[]> => {
    setBrandsLoading(true);
    try {
      const list = await getJson<BrandSummary[]>('/brands/');
      const arr = Array.isArray(list) ? list : [];
      setBrands(arr);
      setSelectedBrandId((current) => {
        if (current && arr.some((b) => b.id === current)) return current;
        return arr.length > 0 ? arr[0].id : null;
      });
      return arr;
    } catch {
      setBrands([]);
      return [];
    } finally {
      setBrandsLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBrands();
  }, [refreshBrands]);

  useEffect(() => {
    try {
      if (selectedBrandId === null) window.localStorage.removeItem(DEFAULT_BRAND_KEY);
      else window.localStorage.setItem(DEFAULT_BRAND_KEY, String(selectedBrandId));
    } catch {
      /* ignore storage */
    }
  }, [selectedBrandId]);

  const notify = useCallback((message: string, type: Toast['type'] = 'info') => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const selectedBrand = useMemo(
    () => brands.find((b) => b.id === selectedBrandId) ?? null,
    [brands, selectedBrandId],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      meta,
      metaStatus,
      brands,
      brandsLoading,
      selectedBrand,
      selectedBrandId,
      selectBrand: setSelectedBrandId,
      refreshBrands,
      notify,
      toasts,
      dismissToast,
    }),
    [meta, metaStatus, brands, brandsLoading, selectedBrand, selectedBrandId, refreshBrands, notify, toasts, dismissToast],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
