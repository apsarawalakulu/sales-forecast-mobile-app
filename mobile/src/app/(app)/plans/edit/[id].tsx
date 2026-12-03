import { useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';

import { apiGetPlan } from '@/api/plans';
import { ErrorState, LoadingState, Screen } from '@/components/layout';
import { errorMessage } from '@/lib/errors';
import { PlanWizard } from '@/features/plans/plan-wizard';
import { useAuth } from '@/providers/auth-provider';

export default function EditPlanScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const planId = Number(params.id);
  const { user } = useAuth();

  const planQuery = useQuery({
    queryKey: ['plan', planId],
    queryFn: () => apiGetPlan(planId),
    enabled: user?.role === 'officer' && Number.isFinite(planId) && planId > 0,
  });

  if (user?.role !== 'officer') {
    return (
      <Screen title="Plan wizard" onBack={() => router.back()}>
        <ErrorState message="Only EDO officers can edit marketing plans." />
      </Screen>
    );
  }

  if (planQuery.isPending) {
    return (
      <Screen title="Plan wizard" onBack={() => router.back()}>
        <LoadingState label="Opening the wizard…" />
      </Screen>
    );
  }

  if (planQuery.isError || !planQuery.data) {
    return (
      <Screen title="Plan wizard" onBack={() => router.back()}>
        <ErrorState
          message={errorMessage(planQuery.error)}
          onRetry={() => planQuery.refetch()}
        />
      </Screen>
    );
  }

  return <PlanWizard plan={planQuery.data} />;
}
