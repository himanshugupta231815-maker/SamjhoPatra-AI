from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class EvidenceFact(BaseModel):
    value: str = ""
    explanation: str = ""
    page: int | None = None
    quote: str = ""


class ConditionFact(BaseModel):
    title: str = ""
    explanation: str = ""
    importance: Literal["low", "medium", "high"] = "medium"
    page: int | None = None
    quote: str = ""


class RiskWarning(BaseModel):
    title: str = ""
    category: Literal["financial", "contractual", "eligibility", "penalty", "deadline", "other"] = "other"
    explanation: str = ""
    why_it_matters: str = ""
    importance: Literal["low", "medium", "high"] = "medium"
    page: int | None = None
    quote: str = ""
    recommended_next_step: str = ""


class AnalysisResult(BaseModel):
    title: EvidenceFact = Field(default_factory=EvidenceFact)
    issuer: EvidenceFact = Field(default_factory=EvidenceFact)
    category: EvidenceFact = Field(default_factory=EvidenceFact)
    summary: str = ""
    explanation: str = ""
    eligibility: list[EvidenceFact] = Field(default_factory=list)
    dates: list[EvidenceFact] = Field(default_factory=list)
    financial_information: list[EvidenceFact] = Field(default_factory=list)
    requirements: list[EvidenceFact] = Field(default_factory=list)
    instructions: list[EvidenceFact] = Field(default_factory=list)
    contacts: list[EvidenceFact] = Field(default_factory=list)
    conditions: list[ConditionFact] = Field(default_factory=list)
    risks: list[RiskWarning] = Field(default_factory=list)
    actions: list[EvidenceFact] = Field(default_factory=list)


class ChatCitation(BaseModel):
    page: int
    quote: str


class ChatOutput(BaseModel):
    answer: str
    citations: list[ChatCitation] = Field(default_factory=list)


class AnalysisTranslation(BaseModel):
    items: list[str] = Field(default_factory=list)


class ChecklistItemOut(BaseModel):
    id: str
    description: str
    source_page: int | None
    completed: bool
    order_index: int
    model_config = ConfigDict(from_attributes=True)


class DocumentOut(BaseModel):
    id: str
    filename: str
    media_type: str
    file_size: int
    category: str | None
    status: str
    error_message: str | None
    language: str
    simple_mode: bool = False
    consented_at: datetime | None = None
    analysis: dict | None
    created_at: datetime
    page_count: int = 0
    checklist: list[ChecklistItemOut] = Field(default_factory=list)


class ChecklistUpdate(BaseModel):
    completed: bool


class ChatRequest(BaseModel):
    question: str = Field(min_length=1, max_length=2000)


class ChatReply(BaseModel):
    id: str
    role: Literal["user", "assistant"]
    content: str
    citations: list[ChatCitation] = Field(default_factory=list)
    created_at: datetime


class LanguageRequest(BaseModel):
    language: Literal["en", "hi", "mr"]


class PreferencesRequest(BaseModel):
    simple_mode: bool


class NarrationRequest(BaseModel):
    language: Literal["en", "hi", "mr"]
    voice: Literal["Charon"] = "Charon"
    style: Literal["documentary"] = "documentary"
    simple_mode: bool = False
    # When present, narrate this saved assistant answer instead of the document explanation.
    message_id: str | None = Field(default=None, min_length=1, max_length=36)


class ConsentRequest(BaseModel):
    consent: bool


class UploadIntentRequest(BaseModel):
    filename: str = Field(min_length=1, max_length=255)
    media_type: str = Field(default="application/octet-stream", max_length=80)
    file_size: int = Field(gt=0)
    consent: bool


class UploadTokenRequest(BaseModel):
    pathname: str = Field(min_length=1, max_length=950)
