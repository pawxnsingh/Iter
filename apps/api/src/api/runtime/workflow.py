from datetime import timedelta

from temporalio import workflow
from temporalio.common import RetryPolicy


@workflow.defn
class SessionLifecycle:
    """Temporal stores opaque identifiers only. Database state survives replay."""

    @workflow.run
    async def run(self, key: str) -> None:
        for _ in range(500):
            delay = await workflow.execute_activity(
                "iter.step",
                key,
                result_type=int,
                start_to_close_timeout=timedelta(minutes=5),
                retry_policy=RetryPolicy(
                    initial_interval=timedelta(seconds=2),
                    maximum_interval=timedelta(seconds=60),
                ),
            )
            if delay < 0:
                return
            if delay:
                await workflow.sleep(delay)
        workflow.continue_as_new(key)
