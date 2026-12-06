import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ordersApi } from '../services/ordersApi';
import { config } from '../config/env';

/** Query keys, kept in one place so mutations invalidate the right data. */
export const orderKeys = {
  all: ['orders'],
  list: () => ['orders', 'list'],
  detail: (id) => ['orders', 'detail', id],
  byRef: (ref) => ['orders', 'ref', ref],
  last: (id) => ['orders', 'tracking', id, 'last'],
  history: (id) => ['orders', 'tracking', id, 'history'],
};

const noRetryOn4xx = (failureCount, error) =>
  error?.status >= 400 && error?.status < 500 ? false : failureCount < 1;

export function useOrders(options = {}) {
  return useQuery({
    queryKey: orderKeys.list(),
    queryFn: ({ signal }) => ordersApi.list(signal),
    ...options,
  });
}

export function useOrder(id, options = {}) {
  return useQuery({
    queryKey: orderKeys.detail(id),
    queryFn: ({ signal }) => ordersApi.get(id, signal),
    enabled: Boolean(id),
    retry: noRetryOn4xx,
    ...options,
  });
}

export function useOrderByReference(ref, options = {}) {
  return useQuery({
    queryKey: orderKeys.byRef(ref),
    queryFn: ({ signal }) => ordersApi.getByReference(ref, signal),
    enabled: Boolean(ref),
    retry: noRetryOn4xx,
    ...options,
  });
}

/** Latest position (gRPC GetLastPosition). Polls while `live` is true. */
export function useLastPosition(id, { enabled = true, live = false } = {}) {
  return useQuery({
    queryKey: orderKeys.last(id),
    queryFn: ({ signal }) => ordersApi.lastPosition(id, signal),
    enabled: Boolean(id) && enabled,
    retry: noRetryOn4xx,
    refetchInterval: live ? config.trackingPollMs : false,
  });
}

/** Full position history (gRPC GetHistory, limit 0 = all). Polls while `live` is true. */
export function useTrackingHistory(id, { enabled = true, live = false } = {}) {
  return useQuery({
    queryKey: orderKeys.history(id),
    queryFn: ({ signal }) => ordersApi.history(id, 0, signal),
    enabled: Boolean(id) && enabled,
    retry: noRetryOn4xx,
    refetchInterval: live ? config.trackingPollMs : false,
  });
}

/** Writes the returned OrderResponse into the cache and refreshes dependent queries. */
function useOrderWriteBack() {
  const queryClient = useQueryClient();
  return (order) => {
    if (order?.id) queryClient.setQueryData(orderKeys.detail(order.id), order);
    queryClient.invalidateQueries({ queryKey: orderKeys.list() });
    if (order?.id) {
      queryClient.invalidateQueries({ queryKey: ['orders', 'tracking', order.id] });
    }
    if (order?.trackingReference) {
      queryClient.invalidateQueries({ queryKey: orderKeys.byRef(order.trackingReference) });
    }
  };
}

export function useCreateOrder() {
  const writeBack = useOrderWriteBack();
  return useMutation({ mutationFn: ordersApi.create, onSuccess: writeBack });
}

export function useConfirmOrder() {
  const writeBack = useOrderWriteBack();
  return useMutation({ mutationFn: (id) => ordersApi.confirm(id), onSuccess: writeBack });
}

export function useCancelOrder() {
  const writeBack = useOrderWriteBack();
  return useMutation({ mutationFn: (id) => ordersApi.cancel(id), onSuccess: writeBack });
}

export function useUpdateOrderStatus() {
  const writeBack = useOrderWriteBack();
  return useMutation({
    mutationFn: ({ id, status }) => ordersApi.updateStatus(id, status),
    onSuccess: writeBack,
  });
}

export function useRecordPosition() {
  const writeBack = useOrderWriteBack();
  return useMutation({
    mutationFn: ({ id, payload }) => ordersApi.recordPosition(id, payload),
    onSuccess: writeBack,
  });
}

export function useDeleteOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => ordersApi.remove(id),
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: orderKeys.detail(id) });
      queryClient.removeQueries({ queryKey: ['orders', 'tracking', id] });
      queryClient.invalidateQueries({ queryKey: orderKeys.list() });
    },
  });
}
