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
    "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
    "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
    "assignee_id": "4fec35e8-a50b-45d1-9633-7a1cd6afc46d",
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
    "created_at": "2026-12-02T17:09:33.203266Z",
    "updated_at": "2026-12-02T17:09:39.729693Z"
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
      "id": "1807efc2-add8-4199-872d-9556d6a14dd7",
      "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "duration_ms": 4,
      "tokens_used": 150,
      "created_at": "2026-12-02T17:09:33.327836Z",
      "completed_at": "2026-12-02T17:09:33.335814Z",
      "lease_until": "2026-12-02T17:10:48.323961Z"
    },
    {
      "id": "e5a56872-2f21-4c72-beea-5808a000c0df",
      "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "duration_ms": 4,
      "tokens_used": null,
      "created_at": "2026-12-02T17:09:36.921765Z",
      "completed_at": "2026-12-02T17:09:36.928975Z",
      "lease_until": "2026-12-02T17:10:51.919251Z"
    },
    {
      "id": "b132e691-2267-4ee6-8577-e93b177a8828",
      "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "duration_ms": 3,
      "tokens_used": null,
      "created_at": "2026-12-02T17:09:37.202686Z",
      "completed_at": "2026-12-02T17:09:37.207207Z",
      "lease_until": "2026-12-02T17:10:52.200173Z"
    }
  ],
  "records": [
    {
      "id": "e725d2b7-272d-4f4c-8d1d-6636ce4e9bc3",
      "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
      "author_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:37.760492Z",
      "updated_at": "2026-12-02T17:09:38.144048Z"
    },
    {
      "id": "41ac6f64-e874-4375-9de0-83e83e2b888a",
      "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
      "author_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:38.561836Z",
      "updated_at": "2026-12-02T17:09:38.561836Z"
    },
    {
      "id": "01096d63-63b0-41fa-ac0c-6b956b3a130f",
      "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
      "author_id": "4fec35e8-a50b-45d1-9633-7a1cd6afc46d",
      "kind": "submission",
      "data": {
        "kind": "submission",
        "title": "Candidate fixture submission",
        "summary": "Completed the synthetic reopen check.",
        "evidence": "Offline fixture evidence only."
      },
      "revision": 2,
      "review_status": "approved",
      "created_at": "2026-12-02T17:09:39.516366Z",
      "updated_at": "2026-12-02T17:09:39.732378Z"
    }
  ],
  "events": [
    {
      "id": "57e7e560-052c-4485-80e7-8bfc781a23ac",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
        "assignee_id": null,
        "mentor_id": null,
        "status": "draft",
        "archived": false,
        "revision": 1,
        "plan": null,
        "review_status": "draft",
        "active_generation_id": null,
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:33.203266Z"
      },
      "created_at": "2026-12-02T17:09:33.207006+00:00"
    },
    {
      "id": "03cf53da-d346-4676-ad42-3515df6a4a1a",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "guidance_requested",
      "task_revision": 2,
      "data": {
        "attempt_id": "1807efc2-add8-4199-872d-9556d6a14dd7"
      },
      "created_at": "2026-12-02T17:09:33.328807+00:00"
    },
    {
      "id": "f1e5e3c2-ba03-403d-9015-cb3d6406363b",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "guidance_completed",
      "task_revision": 3,
      "data": {
        "attempt_id": "1807efc2-add8-4199-872d-9556d6a14dd7",
        "status": "succeeded",
        "error_code": null
      },
      "created_at": "2026-12-02T17:09:33.336814+00:00"
    },
    {
      "id": "2399dc3e-f9ca-4740-9bf9-c6b55e061a2c",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:33.599282+00:00"
    },
    {
      "id": "e1d50e51-08da-40e4-9b6e-9bffd371f022",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:33.850795+00:00"
    },
    {
      "id": "4d52e124-0437-4d10-ace2-89ef1312f9b4",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:34.339194Z"
      },
      "created_at": "2026-12-02T17:09:34.343189+00:00"
    },
    {
      "id": "afe9d2dc-4a57-4584-8c4f-3cfce454ca28",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:34.788888Z"
      },
      "created_at": "2026-12-02T17:09:34.791546+00:00"
    },
    {
      "id": "2a9e097f-4dad-469b-ac79-aaa204342895",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:34.903530+00:00"
    },
    {
      "id": "76934f2f-04b9-4dba-a4f8-7117fdf6d6ce",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:35.310377+00:00"
    },
    {
      "id": "2384350a-dfdc-4ced-af5f-ebe2d69b7261",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:35.435391Z"
      },
      "created_at": "2026-12-02T17:09:35.438396+00:00"
    },
    {
      "id": "2bf2948f-8e57-480a-afe0-37a6264d998d",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:35.724837+00:00"
    },
    {
      "id": "8df55a3d-83b9-4539-9d3f-5a84cb64aa5f",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:35.842487Z"
      },
      "created_at": "2026-12-02T17:09:35.844482+00:00"
    },
    {
      "id": "f72be9c1-c3ec-4f0f-8a51-902ea9020953",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
      "created_at": "2026-12-02T17:09:36.217324+00:00"
    },
    {
      "id": "75e70057-5163-4c8b-8b02-bddb308f3ba7",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:36.331024Z"
      },
      "created_at": "2026-12-02T17:09:36.333413+00:00"
    },
    {
      "id": "d158a5fd-90b6-4145-a13b-50eb4d9a997a",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:36.452527Z"
      },
      "created_at": "2026-12-02T17:09:36.455056+00:00"
    },
    {
      "id": "379c2aad-f751-4282-a323-c0534d92ec65",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:36.793622Z"
      },
      "created_at": "2026-12-02T17:09:36.795074+00:00"
    },
    {
      "id": "94122410-9392-4cf3-9ddf-3cd433a4d226",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "guidance_requested",
      "task_revision": 17,
      "data": {
        "attempt_id": "e5a56872-2f21-4c72-beea-5808a000c0df"
      },
      "created_at": "2026-12-02T17:09:36.921765+00:00"
    },
    {
      "id": "875db81d-c30a-4219-bb7a-362fef7471ba",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "guidance_completed",
      "task_revision": 18,
      "data": {
        "attempt_id": "e5a56872-2f21-4c72-beea-5808a000c0df",
        "status": "failed",
        "error_code": "invalid_output"
      },
      "created_at": "2026-12-02T17:09:36.930910+00:00"
    },
    {
      "id": "8b38fc6b-1e6f-4f8c-8cd1-3333775defba",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:37.092584Z"
      },
      "created_at": "2026-12-02T17:09:37.094199+00:00"
    },
    {
      "id": "53a2d8c5-9be6-488c-b25f-e4180b5e13ad",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "guidance_requested",
      "task_revision": 20,
      "data": {
        "attempt_id": "b132e691-2267-4ee6-8577-e93b177a8828"
      },
      "created_at": "2026-12-02T17:09:37.202686+00:00"
    },
    {
      "id": "b7c4e561-0eb4-4ec7-a71a-7170182612b7",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "guidance_completed",
      "task_revision": 21,
      "data": {
        "attempt_id": "b132e691-2267-4ee6-8577-e93b177a8828",
        "status": "failed",
        "error_code": "provider_unavailable"
      },
      "created_at": "2026-12-02T17:09:37.207876+00:00"
    },
    {
      "id": "2dfe75cd-e7d5-4830-9f03-78d6af8560dd",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "creator_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:33.203266Z",
        "updated_at": "2026-12-02T17:09:37.434538Z"
      },
      "created_at": "2026-12-02T17:09:37.435538+00:00"
    },
    {
      "id": "85be2547-0e87-408f-90be-317e833c8562",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "record_created",
      "task_revision": 23,
      "data": {
        "id": "e725d2b7-272d-4f4c-8d1d-6636ce4e9bc3",
        "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "author_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:37.760492Z",
        "updated_at": "2026-12-02T17:09:37.760492Z"
      },
      "created_at": "2026-12-02T17:09:37.760997+00:00"
    },
    {
      "id": "82f39ab0-df9c-4509-b887-5fb0a69a6cc2",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "record_updated",
      "task_revision": 24,
      "data": {
        "id": "e725d2b7-272d-4f4c-8d1d-6636ce4e9bc3",
        "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "author_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:37.760492Z",
        "updated_at": "2026-12-02T17:09:38.144048Z"
      },
      "created_at": "2026-12-02T17:09:38.145685+00:00"
    },
    {
      "id": "952723f6-4160-48fe-a3bd-8236ba8faecc",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "record_created",
      "task_revision": 25,
      "data": {
        "id": "41ac6f64-e874-4375-9de0-83e83e2b888a",
        "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "author_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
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
        "created_at": "2026-12-02T17:09:38.561836Z",
        "updated_at": "2026-12-02T17:09:38.561836Z"
      },
      "created_at": "2026-12-02T17:09:38.562844+00:00"
    },
    {
      "id": "acadbd93-b58c-4103-8809-974b8d93a981",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "task_assignment_changed",
      "task_revision": 26,
      "data": {
        "assignee_id": "4fec35e8-a50b-45d1-9633-7a1cd6afc46d",
        "mentor_id": null
      },
      "created_at": "2026-12-02T17:09:38.922876+00:00"
    },
    {
      "id": "92a5f614-4079-46fa-9ac3-c0ab03ead44f",
      "actor_id": "4fec35e8-a50b-45d1-9633-7a1cd6afc46d",
      "action": "record_created",
      "task_revision": 27,
      "data": {
        "id": "01096d63-63b0-41fa-ac0c-6b956b3a130f",
        "task_id": "b02167d6-1871-4045-a568-ac3b6632d69c",
        "author_id": "4fec35e8-a50b-45d1-9633-7a1cd6afc46d",
        "kind": "submission",
        "data": {
          "kind": "submission",
          "title": "Candidate fixture submission",
          "summary": "Completed the synthetic reopen check.",
          "evidence": "Offline fixture evidence only."
        },
        "revision": 1,
        "review_status": "unreviewed",
        "created_at": "2026-12-02T17:09:39.516366Z",
        "updated_at": "2026-12-02T17:09:39.516366Z"
      },
      "created_at": "2026-12-02T17:09:39.516366+00:00"
    },
    {
      "id": "4e72021c-c5fa-4d01-924c-b12c771d0432",
      "actor_id": "6c65f7e5-2e9a-4564-b0a1-1cda5f3ceaa9",
      "action": "submission_reviewed",
      "task_revision": 28,
      "data": {
        "record_id": "01096d63-63b0-41fa-ac0c-6b956b3a130f",
        "decision": "approved",
        "comment": "Synthetic evidence reviewed for this test.",
        "record_revision": 2,
        "independent_acceptance": false
      },
      "created_at": "2026-12-02T17:09:39.733906+00:00"
    }
  ],
  "exported_at": "2026-12-02T17:09:40.357391+00:00",
  "limits": [
    "Advisory text only; no code execution or deployment",
    "Schema validation does not verify factual accuracy",
    "Review is not independent acceptance or access approval",
    "Audit is application append-only, not a tamper-proof external ledger"
  ]
}
```
