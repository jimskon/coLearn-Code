-- The AI suggestion a coder started from, if any: { values, reasons, model, at }.
-- Kept so exports can compare the coder's final codes with the AI's.
ALTER TABLE codings
  ADD COLUMN ai_suggestion JSON NULL AFTER rationale;
