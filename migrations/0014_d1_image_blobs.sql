-- Store optimized WebP image bytes in D1; keep metadata in film_images.
-- D1 limits each BLOB/table row to 2,000,000 bytes. The API caps uploads at 1,800,000 bytes.
CREATE TABLE film_image_blobs (
  object_key TEXT PRIMARY KEY REFERENCES film_images(object_key) ON DELETE CASCADE,
  data BLOB NOT NULL CHECK(length(data) BETWEEN 1 AND 1800000)
);
