# Builder task brief

```text
Foundation review fixture
```


```text
Plan a synthetic health-check workflow. No production access.
```


Status: in_progress | Review: pending_review | Revision: 28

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
Revised plan for reopened work.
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
    "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
    "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
    "assignee_id": "5fa3c1c3-6c60-457c-902e-69d094cdc458",
    "mentor_id": null,
    "status": "in_progress",
    "archived": false,
    "revision": 28,
    "plan": {
      "schema_version": "builder-guidance/1.0",
      "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "execution_plan": "Revised plan for reopened work.",
      "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
      "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
    },
    "review_status": "pending_review",
    "active_generation_id": null,
    "created_at": "2026-12-08T12:24:59.280892Z",
    "updated_at": "2026-12-08T12:25:13.576735Z"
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
      "id": "d288d7cc-bf7c-4bbb-9db1-2da77382c177",
      "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
      "duration_ms": 36,
      "tokens_used": 150,
      "created_at": "2026-12-08T12:24:59.696843Z",
      "completed_at": "2026-12-08T12:24:59.760326Z",
      "lease_until": "2026-12-08T12:26:14.682244Z"
    },
    {
      "id": "f90d5ef3-3c79-43f2-a66f-40db8c4c85de",
      "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "base_revision": 16,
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
      "duration_ms": 6,
      "tokens_used": null,
      "created_at": "2026-12-08T12:25:06.765739Z",
      "completed_at": "2026-12-08T12:25:06.771579Z",
      "lease_until": "2026-12-08T12:26:21.759242Z"
    },
    {
      "id": "3f97a4cc-2788-4b88-b1d6-4d9cea74a983",
      "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "base_revision": 19,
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
      "duration_ms": 5,
      "tokens_used": null,
      "created_at": "2026-12-08T12:25:07.076964Z",
      "completed_at": "2026-12-08T12:25:07.085207Z",
      "lease_until": "2026-12-08T12:26:22.072218Z"
    }
  ],
  "records": [
    {
      "id": "9d0ea90b-8c99-4687-91a3-dd3d3a55071b",
      "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
      "author_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
      "created_at": "2026-12-08T12:25:08.157579Z",
      "updated_at": "2026-12-08T12:25:08.896366Z"
    },
    {
      "id": "7d311882-216c-42be-a1e4-69c007d932a3",
      "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
      "author_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
      "created_at": "2026-12-08T12:25:10.576543Z",
      "updated_at": "2026-12-08T12:25:10.576543Z"
    },
    {
      "id": "0ea0bb98-4b2f-4968-8658-346623a1ffcf",
      "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
      "author_id": "5fa3c1c3-6c60-457c-902e-69d094cdc458",
      "kind": "submission",
      "data": {
        "kind": "submission",
        "title": "Candidate fixture submission",
        "summary": "Completed the synthetic reopen check.",
        "evidence": "Offline fixture evidence only."
      },
      "revision": 2,
      "review_status": "approved",
      "created_at": "2026-12-08T12:25:13.178956Z",
      "updated_at": "2026-12-08T12:25:13.591601Z"
    }
  ],
  "events": [
    {
      "id": "2d84b2e8-1608-45fc-909c-4727371fcdd6",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "draft",
        "archived": false,
        "revision": 1,
        "plan": null,
        "review_status": "draft",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:24:59.280892Z"
      },
      "created_at": "2026-12-08T12:24:59.293208+00:00"
    },
    {
      "id": "bc39c86b-1f5f-4264-ab32-c6f28bfdd3c0",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "guidance_requested",
      "task_revision": 2,
      "data": {
        "attempt_id": "d288d7cc-bf7c-4bbb-9db1-2da77382c177"
      },
      "created_at": "2026-12-08T12:24:59.699313+00:00"
    },
    {
      "id": "28fea22c-ad6e-41e9-9ef0-19c07f74dd42",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "guidance_completed",
      "task_revision": 3,
      "data": {
        "attempt_id": "d288d7cc-bf7c-4bbb-9db1-2da77382c177",
        "status": "succeeded",
        "error_code": null
      },
      "created_at": "2026-12-08T12:24:59.762703+00:00"
    },
    {
      "id": "11b99a73-1f98-413d-9282-58ddd17ddc49",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
      "created_at": "2026-12-08T12:25:00.797701+00:00"
    },
    {
      "id": "a5b56c8b-bece-4c13-9dc9-48f8399a048a",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
      "created_at": "2026-12-08T12:25:01.611876+00:00"
    },
    {
      "id": "38b1d165-2399-48ab-8fc1-b43887de180d",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:02.930694Z"
      },
      "created_at": "2026-12-08T12:25:02.946143+00:00"
    },
    {
      "id": "52bbc9e3-1f99-4cf6-a66a-3c5f536844ea",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 7,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification. First concurrent draft.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:04.176648Z"
      },
      "created_at": "2026-12-08T12:25:04.183017+00:00"
    },
    {
      "id": "d9c9ab15-c51f-4a91-9421-b5b033f197dd",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "plan_edited",
      "task_revision": 8,
      "data": {
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "First concurrent plan draft; retain it when saving scope.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "schema_version": "builder-guidance/1.0"
      },
      "created_at": "2026-12-08T12:25:04.301102+00:00"
    },
    {
      "id": "8f8160eb-854d-4323-a249-07ffeb811f80",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "plan_edited",
      "task_revision": 9,
      "data": {
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Second concurrent plan draft; save plan first.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "schema_version": "builder-guidance/1.0"
      },
      "created_at": "2026-12-08T12:25:04.937137+00:00"
    },
    {
      "id": "ec0723ad-07e8-444f-aa6a-4b22cdc7ed57",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 10,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification. Second concurrent draft.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 10,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Second concurrent plan draft; save plan first.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:05.057380Z"
      },
      "created_at": "2026-12-08T12:25:05.060500+00:00"
    },
    {
      "id": "09ebdc1d-9de1-4b0d-ab87-9ae83219f253",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "plan_reviewed",
      "task_revision": 11,
      "data": {
        "decision": "approved",
        "comment": "Reviewing the synthetic revised plan before the done-state check.",
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Second concurrent plan draft; save plan first.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "independent_acceptance": false
      },
      "created_at": "2026-12-08T12:25:05.390347+00:00"
    },
    {
      "id": "5ac42dc0-cacf-4831-b05b-848e5a0ecef1",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 12,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification. Second concurrent draft.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "done",
        "archived": false,
        "revision": 12,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Second concurrent plan draft; save plan first.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "approved",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:05.501258Z"
      },
      "created_at": "2026-12-08T12:25:05.501258+00:00"
    },
    {
      "id": "7c70344d-e0c7-475b-8315-3d463ba699e8",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "plan_edited",
      "task_revision": 13,
      "data": {
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Revised plan for reopened work.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "schema_version": "builder-guidance/1.0"
      },
      "created_at": "2026-12-08T12:25:05.981764+00:00"
    },
    {
      "id": "00c8d4c5-3f3b-42f9-b61b-97f104886f31",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 14,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification. Reopened work.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 14,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Revised plan for reopened work.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:06.099560Z"
      },
      "created_at": "2026-12-08T12:25:06.105671+00:00"
    },
    {
      "id": "2ba0eb2f-b081-49c6-bca0-1daf4e82beec",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 15,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow with additional manual verification. Reopened work.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 15,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Revised plan for reopened work.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:06.222707Z"
      },
      "created_at": "2026-12-08T12:25:06.222707+00:00"
    },
    {
      "id": "9be352d8-6df7-4685-9c1b-ab20959ad695",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 16,
      "data": {
        "title": "Foundation review fixture",
        "description": "malformed output fixture",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 16,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Revised plan for reopened work.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:06.643670Z"
      },
      "created_at": "2026-12-08T12:25:06.647733+00:00"
    },
    {
      "id": "9cf80c1e-e3b5-4c72-9e10-fa7cc1c56777",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "guidance_requested",
      "task_revision": 17,
      "data": {
        "attempt_id": "f90d5ef3-3c79-43f2-a66f-40db8c4c85de"
      },
      "created_at": "2026-12-08T12:25:06.765739+00:00"
    },
    {
      "id": "b40d99c6-e06f-4f2f-9a8c-37e2da6146b2",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "guidance_completed",
      "task_revision": 18,
      "data": {
        "attempt_id": "f90d5ef3-3c79-43f2-a66f-40db8c4c85de",
        "status": "failed",
        "error_code": "invalid_output"
      },
      "created_at": "2026-12-08T12:25:06.780004+00:00"
    },
    {
      "id": "9738dbed-bccb-44f0-b1c0-01d96a6b22e6",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 19,
      "data": {
        "title": "Foundation review fixture",
        "description": "fail provider fixture",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 19,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Revised plan for reopened work.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:06.955844Z"
      },
      "created_at": "2026-12-08T12:25:06.958364+00:00"
    },
    {
      "id": "21921ea9-7b0f-4657-88e9-6e53e96484e7",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "guidance_requested",
      "task_revision": 20,
      "data": {
        "attempt_id": "3f97a4cc-2788-4b88-b1d6-4d9cea74a983"
      },
      "created_at": "2026-12-08T12:25:07.076964+00:00"
    },
    {
      "id": "423376ce-c15e-4f88-9f0e-628c8cd6bd3c",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "guidance_completed",
      "task_revision": 21,
      "data": {
        "attempt_id": "3f97a4cc-2788-4b88-b1d6-4d9cea74a983",
        "status": "failed",
        "error_code": "provider_unavailable"
      },
      "created_at": "2026-12-08T12:25:07.089157+00:00"
    },
    {
      "id": "2b1cc946-3347-4ed6-9152-75fcdfca58c6",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_updated",
      "task_revision": 22,
      "data": {
        "title": "Foundation review fixture",
        "description": "Plan a synthetic health-check workflow. No production access.",
        "owner": "Fixture builder",
        "module_ids": [
          "builder-workflow"
        ],
        "due_date": null,
        "id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "creator_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
        "assignee_id": null,
        "mentor_id": null,
        "status": "in_progress",
        "archived": false,
        "revision": 22,
        "plan": {
          "schema_version": "builder-guidance/1.0",
          "task_understanding": "Offline browser fixture: Task Understanding. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "module_context": "Offline browser fixture: Module Context. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "execution_plan": "Revised plan for reopened work.",
          "risks_failure_points": "Offline browser fixture: Risks / Failure Points. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "what_not_to_do": "Offline browser fixture: What NOT to do. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "integration_notes": "Offline browser fixture: Integration Notes. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>",
          "ai_augmented_workflow": "Offline browser fixture: Suggested AI-Augmented Workflow. Verify this synthetic task with a human. <script>window.guidanceExecuted=true</script>"
        },
        "review_status": "pending_review",
        "active_generation_id": null,
        "created_at": "2026-12-08T12:24:59.280892Z",
        "updated_at": "2026-12-08T12:25:07.396987Z"
      },
      "created_at": "2026-12-08T12:25:07.402281+00:00"
    },
    {
      "id": "ab4b3032-3354-4a4d-8fc2-cb1a66dbe76e",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "record_created",
      "task_revision": 23,
      "data": {
        "id": "9d0ea90b-8c99-4687-91a3-dd3d3a55071b",
        "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "author_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "created_at": "2026-12-08T12:25:08.157579Z",
        "updated_at": "2026-12-08T12:25:08.157579Z"
      },
      "created_at": "2026-12-08T12:25:08.159168+00:00"
    },
    {
      "id": "84ca9c28-fcef-4c85-a51f-a25b0fc75c92",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "record_updated",
      "task_revision": 24,
      "data": {
        "id": "9d0ea90b-8c99-4687-91a3-dd3d3a55071b",
        "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "author_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "created_at": "2026-12-08T12:25:08.157579Z",
        "updated_at": "2026-12-08T12:25:08.896366Z"
      },
      "created_at": "2026-12-08T12:25:08.897453+00:00"
    },
    {
      "id": "5f31e2e1-d0c0-4e64-896b-b9ed72f7c811",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "record_created",
      "task_revision": 25,
      "data": {
        "id": "7d311882-216c-42be-a1e4-69c007d932a3",
        "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "author_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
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
        "created_at": "2026-12-08T12:25:10.576543Z",
        "updated_at": "2026-12-08T12:25:10.576543Z"
      },
      "created_at": "2026-12-08T12:25:10.576543+00:00"
    },
    {
      "id": "d2a4420a-6ab3-4495-842d-101ebec76fad",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "task_assignment_changed",
      "task_revision": 26,
      "data": {
        "assignee_id": "5fa3c1c3-6c60-457c-902e-69d094cdc458",
        "mentor_id": null
      },
      "created_at": "2026-12-08T12:25:11.465973+00:00"
    },
    {
      "id": "217860bc-72d7-4f70-b264-797897fc5849",
      "actor_id": "5fa3c1c3-6c60-457c-902e-69d094cdc458",
      "action": "record_created",
      "task_revision": 27,
      "data": {
        "id": "0ea0bb98-4b2f-4968-8658-346623a1ffcf",
        "task_id": "cf17f01f-9afd-4a8d-8014-d5f5d0b0ebfd",
        "author_id": "5fa3c1c3-6c60-457c-902e-69d094cdc458",
        "kind": "submission",
        "data": {
          "kind": "submission",
          "title": "Candidate fixture submission",
          "summary": "Completed the synthetic reopen check.",
          "evidence": "Offline fixture evidence only."
        },
        "revision": 1,
        "review_status": "unreviewed",
        "created_at": "2026-12-08T12:25:13.178956Z",
        "updated_at": "2026-12-08T12:25:13.178956Z"
      },
      "created_at": "2026-12-08T12:25:13.181495+00:00"
    },
    {
      "id": "8b8c9477-6615-4425-90ea-3ff96ef1eb65",
      "actor_id": "69be78e6-f12f-447e-9586-571353fcb8a7",
      "action": "submission_reviewed",
      "task_revision": 28,
      "data": {
        "record_id": "0ea0bb98-4b2f-4968-8658-346623a1ffcf",
        "decision": "approved",
        "comment": "Synthetic evidence reviewed for this test.",
        "record_revision": 2,
        "independent_acceptance": false
      },
      "created_at": "2026-12-08T12:25:13.599514+00:00"
    }
  ],
  "exported_at": "2026-12-08T12:25:14.479679+00:00",
  "limits": [
    "Advisory text only; no code execution or deployment",
    "Schema validation does not verify factual accuracy",
    "Review is not independent acceptance or access approval",
    "Audit is application append-only, not a tamper-proof external ledger"
  ]
}
```
