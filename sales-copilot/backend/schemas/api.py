"""Request and response contracts shared by the API routes."""

from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, EmailStr, Field

from schemas.company import ICP


class ResearchRequest(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    icp: Optional[ICP] = None
    refresh: bool = False


class ResearchResponse(BaseModel):
    summary: str


class LeadScoreResponse(BaseModel):
    score: int = Field(ge=0, le=100)
    reasoning: List[str]
    recommended_action: Literal["call", "email", "wait", "follow_up"]
    icp_fit: Optional[str] = None


class OutreachEmailResponse(BaseModel):
    subject: str
    body: str
    tone: str


class AgentResearchResponse(BaseModel):
    company_name: str
    summary: Optional[str] = None
    lead_score: Optional[LeadScoreResponse] = None
    outreach: Optional[OutreachEmailResponse] = None
    research_attempts: int = 0
    error: Optional[str] = None
    mode: Optional[str] = None
    agent_steps: Optional[int] = None
    tool_trace: Optional[List[Dict[str, Any]]] = None
    clarify_candidates: Optional[List[str]] = None
    signals: Optional[List[Dict[str, Any]]] = None
    cache_hit: Optional[bool] = None
    id: Optional[int] = None
    sources: List[Dict[str, Any]] = Field(default_factory=list)
    quality: Dict[str, Any] = Field(default_factory=dict)
    duration_ms: Optional[int] = None
    source_mode: str = "live"
    created_at: Optional[str] = None


class BulkRequest(BaseModel):
    companies: List[str] = Field(min_length=1, max_length=50)
    icp: Optional[ICP] = None
    refresh: bool = False


class FeedbackRequest(BaseModel):
    run_id: Optional[int] = None
    company_name: Optional[str] = Field(default=None, max_length=200)
    rating: Literal["up", "down"]
    comment: Optional[str] = Field(default=None, max_length=2000)


class SendEmailRequest(BaseModel):
    to: EmailStr
    subject: str = Field(min_length=1, max_length=500)
    body: str = Field(min_length=1, max_length=50000)
    company_name: Optional[str] = Field(default=None, max_length=200)
    run_id: Optional[int] = None


class CRMPushRequest(BaseModel):
    company_name: str = Field(min_length=1, max_length=200)
    run_id: Optional[int] = None
