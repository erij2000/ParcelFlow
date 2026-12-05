import { useQuery } from '@tanstack/react-query';
import { healthApi } from '../services/healthApi';

/** Polls the gateway's actuator every 30 s to show a connection indicator. */
export function useGatewayHealth() {
  return useQuery({
    queryKey: ['health', 'gateway'],
    queryFn: ({ signal }) => healthApi.gateway(signal),
    refetchInterval: 30000,
    retry: false,
  });
}
