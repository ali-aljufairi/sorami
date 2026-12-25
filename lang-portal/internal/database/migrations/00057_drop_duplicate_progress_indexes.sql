-- +goose NO TRANSACTION

-- +goose Up

/*
Drop indexes that repeat existing ones. Each insert and update on progress and
review_items had to maintain them, and they took memory from the indexes queries use.

- idx_progress_user_due repeats idx_progress_due (user_id, next_due).
- idx_progress_user_type is a prefix of the progress primary key (user_id, item_type, item_id).
- idx_review_items_session is a prefix of the review_items primary key (session_id, item_type, item_id).
- idx_review_items_user_session repeats that primary key.
*/
DROP INDEX CONCURRENTLY IF EXISTS public.idx_progress_user_due;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_progress_user_type;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_review_items_session;
DROP INDEX CONCURRENTLY IF EXISTS public.idx_review_items_user_session;

-- +goose Down

CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_progress_user_due ON public.progress (user_id, next_due);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_progress_user_type ON public.progress (user_id, item_type);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_review_items_session ON public.review_items (session_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS idx_review_items_user_session ON public.review_items (session_id, item_type, item_id);
