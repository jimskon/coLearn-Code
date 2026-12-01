-- A code applies either to the whole unit (question) or to each changed
-- answer within it (step). Existing codes keep applying to the whole unit.
ALTER TABLE codes
  ADD COLUMN scope ENUM('question', 'step') NOT NULL DEFAULT 'question' AFTER type;
