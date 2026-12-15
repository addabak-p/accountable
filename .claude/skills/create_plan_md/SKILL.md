---
name: create_plan_md
description: Creates a markdown plan for the user using the documents intent.md and spec.md.
---
# Create Plan Markdown
Read docs/intent.md and docs/spec.mdand write docs/plan.md with four sections
  - Files that change : This will list all the files that Claude will add or edit
  - Order of work - The steps in implementation order
  - Risks- What could break and how to avoid it
  - Proof- Unit and end-to-end tests to prove it
The packaging structure for the files that are going to be created/changed should be well designed and have a good foundation for future enhancements. Dont want over-engineered abstractions or helpers.
Order the work in phases, with each phase having a clear goal and deliverable.
Dont write any code yet.
Create a  document /docs/traceability.md with a table listing the SpecIds and the phase that it will be delivered in, that can be used for traceability.
