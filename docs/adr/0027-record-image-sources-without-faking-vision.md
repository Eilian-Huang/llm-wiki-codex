# Record Image Sources Without Faking Vision

We decided that image ingest should preserve image provenance even when no OCR or vision extraction is available. A local image can become a raw source record and compiled source page, but deterministic helpers must record `vision_status: not_supplied` unless the agentic layer actually supplies extracted text.

## Consequences

- Image source records belong under `.raw/images/`.
- Compiled image source pages may describe provenance, content type, hash, and supplied vision text.
- Deterministic ingest must not invent captions, OCR, chart values, or visual interpretation.
- Agentic OCR or vision notes are allowed only when explicitly supplied to the helper.
- Lint and examples should treat image provenance as auditable source context, not as proof that visual content was understood.
