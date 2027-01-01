import { useEffect, useState, useRef } from "react";
import { supabase } from "../lib/supabase";

export interface RealtimeTableOptions<T> {
  filterField?: string | null; // Set to null to subscribe without client-side filter (relying on RLS)
  orderByField?: string;
  orderDescending?: boolean;
  mapRow?: (row: any) => T;
  guestData?: T[];
  primaryKeyField?: string; // Optional custom primary key column in the database table (e.g. "date")
  customFetch?: (userId: string) => Promise<any[]>;
  shouldAcceptRow?: (row: any, userId: string) => boolean;
}

const FETCH_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`Timeout loading ${label}`)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export function useRealtimeTable<T extends { id: string | number }>(
  tableName: string,
  userId: string | null,
  options: RealtimeTableOptions<T> = {}
) {
  const [data, setData] = useState<T[]>(() => options.guestData || []);
  const [isLoading, setIsLoading] = useState(false);

  // Use refs for dynamic options to avoid re-triggering the subscription effect unnecessarily
  const mapRowRef = useRef(options.mapRow);
  mapRowRef.current = options.mapRow;

  const guestDataRef = useRef(options.guestData);
  guestDataRef.current = options.guestData;

  const customFetchRef = useRef(options.customFetch);
  customFetchRef.current = options.customFetch;

  const shouldAcceptRowRef = useRef(options.shouldAcceptRow);
  shouldAcceptRowRef.current = options.shouldAcceptRow;

  const hasDataRef = useRef((options.guestData || []).length > 0);
  hasDataRef.current = data.length > 0;

  useEffect(() => {
    if (!userId) {
      setData(guestDataRef.current || []);
      setIsLoading(false);
      return;
    }

    let cancelled = false;
    const filterField = options.filterField !== undefined ? options.filterField : "user_id";
    const orderByField = options.orderByField;
    const orderDescending = options.orderDescending ?? false;
    const mapper = mapRowRef.current || ((row: any) => row as T);

    // Safety guard so a stalled request never traps the UI on skeleton boxes
    const safetyTimer = setTimeout(() => {
      if (!cancelled) setIsLoading(false);
    }, FETCH_TIMEOUT_MS);

    const fetchData = async () => {
      // Only show loading state when we have nothing cached to render yet
      if (!hasDataRef.current) {
        setIsLoading(true);
      }
      try {
        if (customFetchRef.current) {
          const result = await withTimeout(
            customFetchRef.current(userId),
            FETCH_TIMEOUT_MS,
            tableName
          );
          if (!cancelled && result) {
            setData(result.map(mapper));
          }
        } else {
          let query = supabase.from(tableName).select("*");
          if (filterField) {
            query = query.eq(filterField, userId);
          }
          if (orderByField) {
            query = query.order(orderByField, { ascending: !orderDescending });
          }
          const { data: result, error } = await withTimeout(
            Promise.resolve(query),
            FETCH_TIMEOUT_MS,
            tableName
          );
          if (error) throw error;
          if (!cancelled && result) {
            setData(result.map(mapper));
          }
        }
      } catch (err) {
        console.error(`Error loading ${tableName} data:`, err);
      } finally {
        clearTimeout(safetyTimer);
        if (!cancelled) setIsLoading(false);
      }
    };

    fetchData();

    // Subscribe to realtime changes
    const filterString = filterField ? `${filterField}=eq.${userId}` : undefined;

    const channel = supabase
      .channel(`rt-${tableName}-${userId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: tableName,
          filter: filterString,
        },
        (payload) => {
          const mapper = mapRowRef.current || ((row: any) => row as T);
          const shouldAccept = shouldAcceptRowRef.current;

          if (payload.eventType === "INSERT") {
            if (shouldAccept && !shouldAccept(payload.new, userId)) return;
            const newRow = mapper(payload.new);
            setData((prev) => {
              if (prev.some((row) => row.id === newRow.id)) return prev;
              return [newRow, ...prev];
            });
          } else if (payload.eventType === "UPDATE") {
            if (shouldAccept && !shouldAccept(payload.new, userId)) {
              setData((prev) => prev.filter((row) => row.id !== payload.new.id));
              return;
            }
            const updatedRow = mapper(payload.new);
            setData((prev) =>
              prev.map((row) => (row.id === updatedRow.id ? updatedRow : row))
            );
          } else if (payload.eventType === "DELETE") {
            const pkField = options.primaryKeyField ?? "id";
            const deletedId =
              payload.old[pkField] !== undefined
                ? payload.old[pkField]
                : (mapper(payload.old) as any)?.id ?? payload.old.id;
            setData((prev) => prev.filter((row) => row.id !== deletedId));
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      clearTimeout(safetyTimer);
      supabase.removeChannel(channel);
    };
  }, [tableName, userId, options.filterField, options.orderByField, options.orderDescending, options.primaryKeyField]);

  return { data, setData, isLoading };
}
