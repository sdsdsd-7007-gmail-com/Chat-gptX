-- Database-level validation for QQQ Action Card v1.
-- This uses the exact versioned JSON Schema stored in schemas/qqq-action-card.v1.schema.json.

alter table omega.ai_agent_proposal_intake
  add constraint ai_agent_proposal_intake_action_card_schema_v1
  check (extensions.jsonb_matches_schema('{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://qqq.invalid/schemas/qqq-action-card.v1.schema.json",
  "title": "QQQ Governed Action Card v1",
  "type": "object",
  "additionalProperties": false,
  "required": [
    "schema_version",
    "action_id",
    "parent_objective_id",
    "title",
    "description",
    "traceability",
    "expected_outcome",
    "evidence_refs",
    "risk_tier",
    "permission_tier",
    "autonomy_mode",
    "decision_state",
    "target_version",
    "owner",
    "reviewer",
    "dependencies",
    "estimated_effort_hours",
    "acceptance_criteria",
    "stop_conditions",
    "rollback_plan",
    "approval",
    "created_at",
    "review_by",
    "result_evidence"
  ],
  "properties": {
    "schema_version": {
      "const": "1.0"
    },
    "action_id": {
      "type": "string",
      "pattern": "^QAI-ACT-[0-9]{3,}$",
      "maxLength": 100
    },
    "parent_objective_id": {
      "type": "string",
      "minLength": 1,
      "maxLength": 150
    },
    "title": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "description": {
      "type": "string",
      "minLength": 1,
      "maxLength": 4000
    },
    "traceability": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "strategic_ref",
        "conceptual_ref",
        "tactical_ref"
      ],
      "properties": {
        "strategic_ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 150
        },
        "conceptual_ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 150
        },
        "tactical_ref": {
          "type": "string",
          "minLength": 1,
          "maxLength": 150
        }
      }
    },
    "expected_outcome": {
      "type": "string",
      "minLength": 1,
      "maxLength": 2000
    },
    "evidence_refs": {
      "type": "array",
      "minItems": 1,
      "maxItems": 100,
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 2048
      },
      "uniqueItems": true
    },
    "risk_tier": {
      "type": "string",
      "enum": [
        "low",
        "medium",
        "high",
        "critical"
      ]
    },
    "permission_tier": {
      "type": "string",
      "enum": [
        "A0",
        "A1",
        "A2",
        "A3",
        "A4"
      ]
    },
    "autonomy_mode": {
      "type": "string",
      "enum": [
        "read_only",
        "draft_only",
        "sandbox",
        "scoped_repository",
        "human_approved_external"
      ]
    },
    "decision_state": {
      "type": "string",
      "enum": [
        "candidate",
        "needs_evidence",
        "proposed",
        "approved",
        "in_progress",
        "verifying",
        "completed",
        "rejected",
        "deferred",
        "blocked"
      ]
    },
    "target_version": {
      "type": "string",
      "minLength": 1,
      "maxLength": 200
    },
    "owner": {
      "type": [
        "string",
        "null"
      ],
      "maxLength": 200
    },
    "reviewer": {
      "type": [
        "string",
        "null"
      ],
      "maxLength": 200
    },
    "dependencies": {
      "type": "array",
      "items": {
        "type": "string",
        "maxLength": 100
      },
      "uniqueItems": true,
      "maxItems": 200
    },
    "estimated_effort_hours": {
      "type": "number",
      "minimum": 0,
      "maximum": 100000
    },
    "estimated_cost": {
      "type": [
        "object",
        "null"
      ],
      "additionalProperties": false,
      "required": [
        "amount",
        "currency",
        "basis"
      ],
      "properties": {
        "amount": {
          "type": "number",
          "minimum": 0
        },
        "currency": {
          "type": "string",
          "pattern": "^[A-Z]{3}$"
        },
        "basis": {
          "type": "string",
          "minLength": 1,
          "maxLength": 1000
        }
      }
    },
    "acceptance_criteria": {
      "type": "array",
      "minItems": 1,
      "maxItems": 50,
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1000
      }
    },
    "stop_conditions": {
      "type": "array",
      "minItems": 1,
      "maxItems": 50,
      "items": {
        "type": "string",
        "minLength": 1,
        "maxLength": 1000
      }
    },
    "rollback_plan": {
      "type": "string",
      "minLength": 1,
      "maxLength": 2000
    },
    "approval": {
      "type": "object",
      "additionalProperties": false,
      "required": [
        "state",
        "approver_id",
        "approved_at",
        "target_version"
      ],
      "properties": {
        "state": {
          "type": "string",
          "enum": [
            "not_required",
            "pending",
            "approved",
            "rejected",
            "expired"
          ]
        },
        "approver_id": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200
        },
        "approved_at": {
          "type": [
            "string",
            "null"
          ],
          "format": "date-time"
        },
        "target_version": {
          "type": [
            "string",
            "null"
          ],
          "maxLength": 200
        }
      }
    },
    "created_at": {
      "type": "string",
      "format": "date-time"
    },
    "review_by": {
      "type": "string",
      "format": "date"
    },
    "result_evidence": {
      "type": "array",
      "items": {
        "type": "string",
        "maxLength": 2048
      },
      "uniqueItems": true,
      "maxItems": 100
    },
    "recommendation_type": {
      "type": "string",
      "enum": [
        "STRATEGIC",
        "OPERATIONAL",
        "RISK_TREATMENT",
        "CAPABILITY_GAP",
        "COST_EFFICIENCY",
        "KNOWLEDGE",
        "INNOVATION",
        "RESILIENCE"
      ]
    },
    "priority_score": {
      "type": "number",
      "minimum": 0,
      "maximum": 100
    },
    "confidence_pct": {
      "type": "number",
      "minimum": 0,
      "maximum": 100
    }
  },
  "allOf": [
    {
      "if": {
        "anyOf": [
          {
            "properties": {
              "risk_tier": {
                "enum": [
                  "high",
                  "critical"
                ]
              }
            },
            "required": [
              "risk_tier"
            ]
          },
          {
            "properties": {
              "permission_tier": {
                "const": "A4"
              }
            },
            "required": [
              "permission_tier"
            ]
          }
        ]
      },
      "then": {
        "properties": {
          "approval": {
            "properties": {
              "state": {
                "enum": [
                  "pending",
                  "approved"
                ]
              }
            },
            "required": [
              "state"
            ]
          }
        }
      }
    },
    {
      "if": {
        "allOf": [
          {
            "anyOf": [
              {
                "properties": {
                  "risk_tier": {
                    "enum": [
                      "high",
                      "critical"
                    ]
                  }
                },
                "required": [
                  "risk_tier"
                ]
              },
              {
                "properties": {
                  "permission_tier": {
                    "const": "A4"
                  }
                },
                "required": [
                  "permission_tier"
                ]
              }
            ]
          },
          {
            "properties": {
              "decision_state": {
                "enum": [
                  "approved",
                  "in_progress",
                  "verifying",
                  "completed"
                ]
              }
            },
            "required": [
              "decision_state"
            ]
          }
        ]
      },
      "then": {
        "properties": {
          "approval": {
            "properties": {
              "state": {
                "const": "approved"
              },
              "approver_id": {
                "type": "string",
                "minLength": 1
              },
              "approved_at": {
                "type": "string",
                "format": "date-time"
              },
              "target_version": {
                "type": "string",
                "minLength": 1
              }
            },
            "required": [
              "state",
              "approver_id",
              "approved_at",
              "target_version"
            ]
          }
        }
      }
    },
    {
      "if": {
        "properties": {
          "decision_state": {
            "const": "completed"
          }
        },
        "required": [
          "decision_state"
        ]
      },
      "then": {
        "properties": {
          "result_evidence": {
            "minItems": 1
          }
        }
      }
    }
  ]
}
'::json, action_card));

alter table omega.ai_agent_proposal_intake
  add constraint ai_agent_proposal_intake_action_id_matches
  check (action_card->>'action_id' = action_id);

alter table omega.ai_agent_proposal_intake
  add constraint ai_agent_proposal_intake_target_version_matches
  check (action_card->>'target_version' = target_version);

alter table omega.ai_agent_proposal_intake
  add constraint ai_agent_proposal_intake_candidate_state_only
  check (action_card->>'decision_state' in ('candidate','needs_evidence','proposed'));

alter table omega.ai_agent_proposal_intake
  add constraint ai_agent_proposal_intake_not_preapproved
  check (action_card #>> '{approval,state}' <> 'approved');

alter table omega.ai_agent_proposal_intake
  add constraint ai_agent_proposal_intake_high_risk_pending
  check (
    (
      action_card->>'risk_tier' not in ('high','critical')
      and action_card->>'permission_tier' <> 'A4'
    )
    or action_card #>> '{approval,state}' = 'pending'
  );

comment on constraint ai_agent_proposal_intake_action_card_schema_v1
  on omega.ai_agent_proposal_intake is
  'Validates complete QQQ Action Card v1 against the versioned Draft 2020-12 JSON Schema at the database boundary.';
