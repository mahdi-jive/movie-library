-- Seed the process ledger from work already completed by the legacy queues.
-- Existing review results represent completed review attempts, including items needing attention.
INSERT OR IGNORE INTO film_process_attempts(
  film_id,process_key,status,last_attempt_at,attempt_count,last_error,result_json,updated_at
)
SELECT film_id,'content_review','completed',COALESCE(checked_at,CURRENT_TIMESTAMP),1,NULL,
       json_object('source','content_review_state','review_status',status,'issues_json',issues_json),
       COALESCE(checked_at,CURRENT_TIMESTAMP)
FROM content_review_state;

-- Preserve terminal image results and prior attempts so ordinary runs do not repeat them.
INSERT OR IGNORE INTO film_process_attempts(
  film_id,process_key,status,last_attempt_at,attempt_count,last_error,result_json,updated_at
)
SELECT film_id,'image_backfill',
       CASE status
         WHEN 'done' THEN 'completed'
         WHEN 'not_found' THEN 'not_found'
         WHEN 'failed' THEN 'failed'
         ELSE 'attempted'
       END,
       COALESCE(updated_at,CURRENT_TIMESTAMP),
       MAX(1,COALESCE(attempts,0)),
       last_error,
       json_object('source','film_image_backfill','queue_status',status),
       COALESCE(updated_at,CURRENT_TIMESTAMP)
FROM film_image_backfill
WHERE status IN ('done','not_found','failed') OR COALESCE(attempts,0)>0;
