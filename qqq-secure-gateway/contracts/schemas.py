from datetime import datetime
from typing import Any, Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict, Field, StrictInt, StrictStr, field_validator

class StrictContract(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True, frozen=True, populate_by_name=True)

class GatewayHeaders(StrictContract):
    identity: StrictStr = Field(alias="X-QQQ-Identity", min_length=8, max_length=128)
    signature: StrictStr = Field(alias="X-QQQ-Signature", pattern=r"^[a-fA-F0-9]{64}$")
    timestamp: StrictInt = Field(alias="X-QQQ-Timestamp", ge=0)
    nonce: StrictStr = Field(alias="X-QQQ-Nonce", min_length=16, max_length=256)
    idempotency_key: UUID = Field(alias="X-Idempotency-Key")

class OutboundWebhookContract(StrictContract):
    event_id: UUID
    event_version: Literal["1.1"]
    source_unit: StrictStr = Field(min_length=3, max_length=128)
    event_type: StrictStr = Field(min_length=3, max_length=128)
    issued_at: datetime
    payload: dict[str, Any]
    audit_hash: StrictStr = Field(pattern=r"^[a-fA-F0-9]{64}$")

    @field_validator("issued_at")
    @classmethod
    def require_timezone(cls, value: datetime):
        if value.tzinfo is None or value.utcoffset() is None:
            raise ValueError("issued_at must include a timezone")
        return value
