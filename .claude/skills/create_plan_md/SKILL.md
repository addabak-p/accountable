---
name: create_plan_md
description: Creates a markdown plan for the user using the documents intent.md and spec.md.
---
# Create Plan Markdown
Read docs/spec.md and docs/changes/<branch name>/intent.md, and write docs/changes/<branch name>/plan.md with four sections
  - Files that change : This will list all the files that Claude will add or edit
  - Order of work - The steps in implementation order
  - Risks- What could break and how to avoid it
  - Proof- Unit and end-to-end tests to prove it
The packaging structure for the files that are going to be created/changed should be well designed and have a good foundation for future enhancements. Dont want over-engineered abstractions or helpers.
Order the work in phases, with each phase having a clear goal and deliverable.
Also update docs/spec.md with any changes that describe the product with this change, as it will be once this change is merged.
Dont write any code yet.
Create a document docs/changes/<branch name>/traceability.md with a table listing the SpecIds and the phase that it will be delivered in, that can be used for traceability.
