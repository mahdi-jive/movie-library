# Production deployment trigger

This file records the deployment of the bounded admin content-backfill runner.

The runner is started from the authenticated admin content-management page, processes at most ten films per request, and stops safely when no pending work remains or progress stalls. No scheduled or perpetual background job is enabled.
