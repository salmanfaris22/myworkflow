-- Remove all workspace data; keeps schema and admin user(s).
TRUNCATE TABLE
  sessions,
  comments,
  activity_logs,
  chat_messages,
  chat_read_state,
  items,
  sprints,
  releases,
  item_types
RESTART IDENTITY CASCADE;
