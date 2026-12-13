# Hackathon upgrade implementation checklist

Status is recorded after implementation and local verification; unchecked items remain outstanding.

- [x] Inspect the existing React, FastAPI, database, AI, evidence, session, upload/delete, and test paths.
- [x] Keep existing visual identity and add features in its existing component style.
- [x] Require fresh upload consent, persist its timestamp and policy version, and gate analysis of legacy uploads.
- [x] Add a session-scoped delete-all endpoint with associated-record cascade and staged private-file cleanup.
- [x] Add structured potential-risk extraction and exact page-quote validation.
- [x] Add professional-advice disclaimer to upload, explanation, and conditions views.
- [x] Add multilingual browser read-aloud controls.
- [x] Add persisted Simple Mode for analysis, translation, checklist text, and chat prompts.
- [x] Add verified-deadline ICS export, suppressing ambiguous dates.
- [x] Create the three-page fictional scholarship PDF and expected-results reference.
- [x] Expand tests for new consent, delete-all isolation, risks, and Simple Mode behavior.
- [x] Update the project README with the complete current feature and API documentation.
- [x] Run backend tests, frontend type/lint check, and production build.
- [x] Run the fictional sample through real Gemini analysis, English/Hindi/Marathi processing, Simple Mode, cited chat, unsupported question, and isolated deletion/session checks.
- [x] Start the local FastAPI and Vite services and confirm their HTTP endpoints and browser page load.
