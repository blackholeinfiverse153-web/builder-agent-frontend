# Builder task brief

```text
Foundation review fixture
```


```text
Plan a synthetic health-check workflow. No production access.
```


Status: in_progress | Review: pending_review | Revision: 20

## Owner

```text
Fixture builder
```


## Module context

```text
{
  "registry_version": "2026-12-02.1",
  "modules": [
    {
      "id": "builder-workflow",
      "name": "Builder task workspace",
      "purpose": "Structure assigned engineering work into reviewable plans and evidence.",
      "current_state": "LOCAL_IMPLEMENTATION",
      "verification": "Source maintained in this repository; deployment and human acceptance UNVERIFIED.",
      "owner": "Riddhi Khatate (workflow), Hemanth (API/platform)",
      "owner_source": "User-provided 2 December foundation assignment; ownership of this build only.",
      "inputs": [
        "Task scope",
        "Public module context",
        "Human edits"
      ],
      "outputs": [
        "Seven-section draft",
        "Review record",
        "Evidence packet"
      ],
      "dependencies": [
        "Authenticated API",
        "Task database",
        "Optional configured AI provider"
      ],
      "boundaries": [
        "No AI tool calls",
        "No code execution",
        "Review never deploys or grants access"
      ]
    }
  ]
}
```


## Task Understanding

```text
Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>
```


## Module Context

```text
Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>
```


## Execution Plan

```text
Human edited plan: inspect only the synthetic health response.
```


## Risks / Failure Points

```text
Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>
```


## What NOT to do

```text
Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>
```


## Integration Notes

```text
Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>
```


## Suggested AI-Augmented Workflow

```text
Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>
```


## Review packet

```text
{
  "packet_version": "builder-review/1.0",
  "task": {
    "title": "Foundation review fixture",
    "description": "Plan a synthetic health-check workflow. No production access.",
    "owner": "Fixture builder",
    "module_ids": [
      "builder-workflow"
    ],
    "due_date": null,
    "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
    "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
    "assignee_id": "3f9af519-4378-4597-b6df-eed7278caf80",
    "mentor_id": null,
    "status": "in_progress",
    "archived": false,
    "revision": 20,
    "plan": {
      "schema_version": "builder-guidance/1.0",
      "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "execution_plan": "Human edited plan: inspect only the synthetic health response.",
      "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
    },
    "review_status": "pending_review",
    "active_generation_id": null,
    "created_at": "2026-12-02T07:35:05.753710Z",
    "updated_at": "2026-12-02T07:38:31.934291Z"
  },
  "module_context": {
    "registry_version": "2026-12-02.1",
    "modules": [
      {
        "id": "builder-workflow",
        "name": "Builder task workspace",
        "purpose": "Structure assigned engineering work into reviewable plans and evidence.",
        "current_state": "LOCAL_IMPLEMENTATION",
        "verification": "Source maintained in this repository; deployment and human acceptance UNVERIFIED.",
        "owner": "Riddhi Khatate (workflow), Hemanth (API/platform)",
        "owner_source": "User-provided 2 December foundation assignment; ownership of this build only.",
        "inputs": [
          "Task scope",
          "Public module context",
          "Human edits"
        ],
        "outputs": [
          "Seven-section draft",
          "Review record",
          "Evidence packet"
        ],
        "dependencies": [
          "Authenticated API",
          "Task database",
          "Optional configured AI provider"
        ],
        "boundaries": [
          "No AI tool calls",
          "No code execution",
          "Review never deploys or grants access"
        ]
      }
    ]
  },
  "guidance_attempts": [
    {
      "id": "bd9e05bc-7689-419d-b25d-1122509ca3ee",
      "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "base_revision": 1,
      "status": "succeeded",
      "provider": "offline-test-double",
      "model": "guidance-browser-fixture",
      "schema_version": "builder-guidance/1.0",
      "template_version": "builder-planning/1.0",
      "input_snapshot": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow. No production access.",
        "module_context": {
          "registry_version": "2026-12-02.1",
          "modules": [
            {
              "id": "builder-workflow",
              "name": "Builder task workspace",
              "purpose": "Structure assigned engineering work into reviewable plans and evidence.",
              "current_state": "LOCAL_IMPLEMENTATION",
              "verification": "Source maintained in this repository; deployment and human acceptance UNVERIFIED.",
              "owner": "Riddhi Khatate (workflow), Hemanth (API/platform)",
              "owner_source": "User-provided 2 December foundation assignment; ownership of this build only.",
              "inputs": [
                "Task scope",
                "Public module context",
                "Human edits"
              ],
              "outputs": [
                "Seven-section draft",
                "Review record",
                "Evidence packet"
              ],
              "dependencies": [
                "Authenticated API",
                "Task database",
                "Optional configured AI provider"
              ],
              "boundaries": [
                "No AI tool calls",
                "No code execution",
                "Review never deploys or grants access"
              ]
            }
          ]
        },
        "schema_version": "builder-guidance/1.0",
        "template_version": "builder-planning/1.0"
      },
      "output": {
        "schema_version": "builder-guidance/1.0",
        "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
        "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
        "execution_plan": "Offline browser fixture: Execution Plan. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
        "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
        "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
        "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
        "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
      },
      "output_sha256": "dbfa792eb8adc20389d2f51a6fab607fefb59c43b08709be81139dadf2ccdf0e",
      "error_code": null,
      "error_message": null,
      "duration_ms": 8,
      "tokens_used": 150,
      "created_at": "2026-12-02T07:35:30.878290Z",
      "completed_at": "2026-12-02T07:35:30.889392Z",
      "lease_until": "2026-12-02T07:36:45.869729Z"
    },
    {
      "id": "9307ff3b-4133-47bb-9816-6b11837eb13e",
      "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "base_revision": 8,
      "status": "failed",
      "provider": "offline-test-double",
      "model": "guidance-browser-fixture",
      "schema_version": "builder-guidance/1.0",
      "template_version": "builder-planning/1.0",
      "input_snapshot": {
        "title": "Foundation review fixture",
        "description": "malformed output fixture",
        "module_context": {
          "registry_version": "2026-12-02.1",
          "modules": [
            {
              "id": "builder-workflow",
              "name": "Builder task workspace",
              "purpose": "Structure assigned engineering work into reviewable plans and evidence.",
              "current_state": "LOCAL_IMPLEMENTATION",
              "verification": "Source maintained in this repository; deployment and human acceptance UNVERIFIED.",
              "owner": "Riddhi Khatate (workflow), Hemanth (API/platform)",
              "owner_source": "User-provided 2 December foundation assignment; ownership of this build only.",
              "inputs": [
                "Task scope",
                "Public module context",
                "Human edits"
              ],
              "outputs": [
                "Seven-section draft",
                "Review record",
                "Evidence packet"
              ],
              "dependencies": [
                "Authenticated API",
                "Task database",
                "Optional configured AI provider"
              ],
              "boundaries": [
                "No AI tool calls",
                "No code execution",
                "Review never deploys or grants access"
              ]
            }
          ]
        },
        "schema_version": "builder-guidance/1.0",
        "template_version": "builder-planning/1.0"
      },
      "output": null,
      "output_sha256": "a763dc5ad0a5373e62351e9eed7ea78de98cb5d95cf036f446139e166b24d068",
      "error_code": "invalid_output",
      "error_message": "The AI response did not match the seven-section schema. No plan was changed.",
      "duration_ms": 4,
      "tokens_used": null,
      "created_at": "2026-12-02T07:37:13.064004Z",
      "completed_at": "2026-12-02T07:37:13.077428Z",
      "lease_until": "2026-12-02T07:38:28.061982Z"
    },
    {
      "id": "30020bfd-e311-4758-a09f-b25b96903400",
      "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "base_revision": 11,
      "status": "failed",
      "provider": "offline-test-double",
      "model": "guidance-browser-fixture",
      "schema_version": "builder-guidance/1.0",
      "template_version": "builder-planning/1.0",
      "input_snapshot": {
        "title": "Foundation review fixture",
        "description": "fail provider fixture",
        "module_context": {
          "registry_version": "2026-12-02.1",
          "modules": [
            {
              "id": "builder-workflow",
              "name": "Builder task workspace",
              "purpose": "Structure assigned engineering work into reviewable plans and evidence.",
              "current_state": "LOCAL_IMPLEMENTATION",
              "verification": "Source maintained in this repository; deployment and human acceptance UNVERIFIED.",
              "owner": "Riddhi Khatate (workflow), Hemanth (API/platform)",
              "owner_source": "User-provided 2 December foundation assignment; ownership of this build only.",
              "inputs": [
                "Task scope",
                "Public module context",
                "Human edits"
              ],
              "outputs": [
                "Seven-section draft",
                "Review record",
                "Evidence packet"
              ],
              "dependencies": [
                "Authenticated API",
                "Task database",
                "Optional configured AI provider"
              ],
              "boundaries": [
                "No AI tool calls",
                "No code execution",
                "Review never deploys or grants access"
              ]
            }
          ]
        },
        "schema_version": "builder-guidance/1.0",
        "template_version": "builder-planning/1.0"
      },
      "output": null,
      "output_sha256": null,
      "error_code": "provider_unavailable",
      "error_message": "Offline test fixture: guidance provider unavailable.",
      "duration_ms": 3,
      "tokens_used": null,
      "created_at": "2026-12-02T07:37:13.371493Z",
      "completed_at": "2026-12-02T07:37:13.379424Z",
      "lease_until": "2026-12-02T07:38:28.367746Z"
    }
  ],
  "records": [
    {
      "id": "bfd7f3e6-c744-4361-836d-10966f7be6eb",
      "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
      "author_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "kind": "test_case",
      "data": {
        "kind": "test_case",
        "title": "Reopen the saved task",
        "steps": "Create, save and reopen the synthetic task.",
        "expected": "The saved title and plan remain available.",
        "actual": "Saved plan reappeared after reload.",
        "result": "passed",
        "evidence": "Automated Chromium fixture screenshot task-plan-desktop.png"
      },
      "revision": 2,
      "review_status": "unreviewed",
      "created_at": "2026-12-02T07:37:39.046184Z",
      "updated_at": "2026-12-02T07:37:39.448664Z"
    },
    {
      "id": "8e404480-2741-40c2-afb4-6224dc6f6946",
      "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
      "author_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "kind": "defect",
      "data": {
        "kind": "defect",
        "title": "Synthetic defect for workflow training",
        "steps": "Use the synthetic fixture.",
        "expected": "Expected fixture behavior.",
        "actual": "Synthetic discrepancy, not a production defect.",
        "severity": "low",
        "status": "open",
        "evidence": "Training record only."
      },
      "revision": 1,
      "review_status": "unreviewed",
      "created_at": "2026-12-02T07:38:05.613312Z",
      "updated_at": "2026-12-02T07:38:05.613312Z"
    },
    {
      "id": "37451d9d-f2a4-46c8-b5d5-99bfb2f2f7bf",
      "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
      "author_id": "3f9af519-4378-4597-b6df-eed7278caf80",
      "kind": "submission",
      "data": {
        "kind": "submission",
        "title": "Candidate fixture submission",
        "summary": "Completed the synthetic reopen check.",
        "evidence": "Offline fixture evidence only."
      },
      "revision": 2,
      "review_status": "approved",
      "created_at": "2026-12-02T07:38:31.667095Z",
      "updated_at": "2026-12-02T07:38:31.936296Z"
    }
  ],
  "events": [
    {
      "id": "969c9d51-e0d0-4beb-aa32-2f21572ff3b1",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_created",
      "task_revision": 1,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow. No production access.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "assignee_id": null,
        "mentor_id": null,
        "status": "draft",
        "archived": false,
        "revision": 1,
        "plan": null,
        "review_status": "draft",
        "active_generation_id": null,
        "created_at": "2026-12-02T07:35:05.753710Z",
        "updated_at": "2026-12-02T07:35:05.753710Z"
      },
      "created_at": "2026-12-02T07:35:05.759229+00:00"
    },
    {
      "id": "3148dd51-86cf-46d2-a2bf-bde0b242bc69",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "guidance_requested",
      "task_revision": 2,
      "data": {
        "attempt_id": "bd9e05bc-7689-419d-b25d-1122509ca3ee"
      },
      "created_at": "2026-12-02T07:35:30.879295+00:00"
    },
    {
      "id": "e741c4f3-ae6d-45b2-82c6-123e3f6c7d86",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "guidance_completed",
      "task_revision": 3,
      "data": {
        "attempt_id": "bd9e05bc-7689-419d-b25d-1122509ca3ee",
        "status": "succeeded",
        "error_code": null
      },
      "created_at": "2026-12-02T07:35:30.889392+00:00"
    },
    {
      "id": "89eda562-71d0-451e-9b21-e8b6bb4a6945",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "plan_edited",
      "task_revision": 4,
      "data": {
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "schema_version": "builder-guidance/1.0"
      },
      "created_at": "2026-12-02T07:35:56.332583+00:00"
    },
    {
      "id": "76cc0db7-d0d3-4c6f-a330-f29303d81f16",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "plan_reviewed",
      "task_revision": 5,
      "data": {
        "decision": "approved",
        "comment": "Reviewed this offline synthetic fixture. No independent acceptance claimed.",
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "independent_acceptance": false
      },
      "created_at": "2026-12-02T07:35:56.714371+00:00"
    },
    {
      "id": "a43bdc49-671a-4030-9b2f-a352e129a795",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_updated",
      "task_revision": 6,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 6,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-02T07:35:05.753710Z",
        "updated_at": "2026-12-02T07:36:22.356212Z"
      },
      "created_at": "2026-12-02T07:36:22.360890+00:00"
    },
    {
      "id": "63577817-b193-48ce-9b07-70ade4899c3d",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_updated",
      "task_revision": 7,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 7,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-02T07:35:05.753710Z",
        "updated_at": "2026-12-02T07:36:47.493914Z"
      },
      "created_at": "2026-12-02T07:36:47.496777+00:00"
    },
    {
      "id": "c562dc64-934a-4d53-be1f-70ea15af3e5c",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_updated",
      "task_revision": 8,
      "data": {
        "title": "Foundation review fixture",
        "description": "malformed output fixture",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 8,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-02T07:35:05.753710Z",
        "updated_at": "2026-12-02T07:37:12.942397Z"
      },
      "created_at": "2026-12-02T07:37:12.948283+00:00"
    },
    {
      "id": "1e2507e6-47b8-421c-a7a1-54cd394cc409",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "guidance_requested",
      "task_revision": 9,
      "data": {
        "attempt_id": "9307ff3b-4133-47bb-9816-6b11837eb13e"
      },
      "created_at": "2026-12-02T07:37:13.064004+00:00"
    },
    {
      "id": "f8438b28-97f7-45a2-a4d1-34bcd055e123",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "guidance_completed",
      "task_revision": 10,
      "data": {
        "attempt_id": "9307ff3b-4133-47bb-9816-6b11837eb13e",
        "status": "failed",
        "error_code": "invalid_output"
      },
      "created_at": "2026-12-02T07:37:13.078469+00:00"
    },
    {
      "id": "0daa781c-857c-4ab3-bc60-028a9883bb2d",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_updated",
      "task_revision": 11,
      "data": {
        "title": "Foundation review fixture",
        "description": "fail provider fixture",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 11,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-02T07:35:05.753710Z",
        "updated_at": "2026-12-02T07:37:13.253785Z"
      },
      "created_at": "2026-12-02T07:37:13.256810+00:00"
    },
    {
      "id": "25dd575c-95c2-4561-929f-059d92976bcd",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "guidance_requested",
      "task_revision": 12,
      "data": {
        "attempt_id": "30020bfd-e311-4758-a09f-b25b96903400"
      },
      "created_at": "2026-12-02T07:37:13.371930+00:00"
    },
    {
      "id": "96c0b1a8-8046-4eed-8ac6-8b17bd261b5a",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "guidance_completed",
      "task_revision": 13,
      "data": {
        "attempt_id": "30020bfd-e311-4758-a09f-b25b96903400",
        "status": "failed",
        "error_code": "provider_unavailable"
      },
      "created_at": "2026-12-02T07:37:13.380823+00:00"
    },
    {
      "id": "ef9d7460-c2e7-4334-b343-1faadf79c1a6",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_updated",
      "task_revision": 14,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow. No production access.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "creator_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 14,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Human edited plan: inspect only the synthetic health response.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-02T07:35:05.753710Z",
        "updated_at": "2026-12-02T07:37:38.646204Z"
      },
      "created_at": "2026-12-02T07:37:38.650249+00:00"
    },
    {
      "id": "4ca8525d-52d8-48d9-a7be-406ab307cee9",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "record_created",
      "task_revision": 15,
      "data": {
        "id": "bfd7f3e6-c744-4361-836d-10966f7be6eb",
        "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "author_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "kind": "test_case",
        "data": {
          "kind": "test_case",
          "title": "Reopen the saved task",
          "steps": "Create, save and reopen the synthetic task.",
          "expected": "The saved title and plan remain available.",
          "actual": "",
          "result": "not_run",
          "evidence": ""
        },
        "revision": 1,
        "review_status": "unreviewed",
        "created_at": "2026-12-02T07:37:39.046184Z",
        "updated_at": "2026-12-02T07:37:39.046184Z"
      },
      "created_at": "2026-12-02T07:37:39.048430+00:00"
    },
    {
      "id": "1243180c-2ab2-4af2-9c26-cf305aa1f246",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "record_updated",
      "task_revision": 16,
      "data": {
        "id": "bfd7f3e6-c744-4361-836d-10966f7be6eb",
        "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "author_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "kind": "test_case",
        "data": {
          "kind": "test_case",
          "title": "Reopen the saved task",
          "steps": "Create, save and reopen the synthetic task.",
          "expected": "The saved title and plan remain available.",
          "actual": "Saved plan reappeared after reload.",
          "result": "passed",
          "evidence": "Automated Chromium fixture screenshot task-plan-desktop.png"
        },
        "revision": 2,
        "review_status": "unreviewed",
        "created_at": "2026-12-02T07:37:39.046184Z",
        "updated_at": "2026-12-02T07:37:39.448664Z"
      },
      "created_at": "2026-12-02T07:37:39.451708+00:00"
    },
    {
      "id": "e7606b2c-ff11-454b-90be-f7bbb4050cde",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "record_created",
      "task_revision": 17,
      "data": {
        "id": "8e404480-2741-40c2-afb4-6224dc6f6946",
        "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "author_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
        "kind": "defect",
        "data": {
          "kind": "defect",
          "title": "Synthetic defect for workflow training",
          "steps": "Use the synthetic fixture.",
          "expected": "Expected fixture behavior.",
          "actual": "Synthetic discrepancy, not a production defect.",
          "severity": "low",
          "status": "open",
          "evidence": "Training record only."
        },
        "revision": 1,
        "review_status": "unreviewed",
        "created_at": "2026-12-02T07:38:05.613312Z",
        "updated_at": "2026-12-02T07:38:05.613312Z"
      },
      "created_at": "2026-12-02T07:38:05.613851+00:00"
    },
    {
      "id": "90234f32-4fea-42e2-aeb5-d3a5f7e568d7",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "task_assignment_changed",
      "task_revision": 18,
      "data": {
        "assignee_id": "3f9af519-4378-4597-b6df-eed7278caf80",
        "mentor_id": null
      },
      "created_at": "2026-12-02T07:38:31.048409+00:00"
    },
    {
      "id": "ae22063d-13c6-4baf-98d6-68dc634cda94",
      "actor_id": "3f9af519-4378-4597-b6df-eed7278caf80",
      "action": "record_created",
      "task_revision": 19,
      "data": {
        "id": "37451d9d-f2a4-46c8-b5d5-99bfb2f2f7bf",
        "task_id": "980da978-00c0-47b0-bc4e-8c377e25114f",
        "author_id": "3f9af519-4378-4597-b6df-eed7278caf80",
        "kind": "submission",
        "data": {
          "kind": "submission",
          "title": "Candidate fixture submission",
          "summary": "Completed the synthetic reopen check.",
          "evidence": "Offline fixture evidence only."
        },
        "revision": 1,
        "review_status": "unreviewed",
        "created_at": "2026-12-02T07:38:31.667095Z",
        "updated_at": "2026-12-02T07:38:31.667095Z"
      },
      "created_at": "2026-12-02T07:38:31.667620+00:00"
    },
    {
      "id": "2b01a2f9-1540-49e2-b736-bd4d34dc7c0a",
      "actor_id": "f6a08059-0df4-425b-94f8-09cc2ca5c52e",
      "action": "submission_reviewed",
      "task_revision": 20,
      "data": {
        "record_id": "37451d9d-f2a4-46c8-b5d5-99bfb2f2f7bf",
        "decision": "approved",
        "comment": "Synthetic evidence reviewed for this test.",
        "record_revision": 2,
        "independent_acceptance": false
      },
      "created_at": "2026-12-02T07:38:31.938304+00:00"
    }
  ],
  "exported_at": "2026-12-02T07:39:22.787274+00:00",
  "limits": [
    "Advisory text only; no code execution or deployment",
    "Schema validation does not verify factual accuracy",
    "Review is not independent acceptance or access approval",
    "Audit is application append-only, not a tamper-proof external ledger"
  ]
}
```
