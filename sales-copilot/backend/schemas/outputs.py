from __future__ import annotations

from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class LeadScore(BaseModel):
    score: int = Field(
        ge=0,
        le=100,
        description="0-100 score where higher = more attractive outbound target.",
    )
    reasoning: List[str] = Field(
        description=(
            "Specific, cited signals that drove the score. Each bullet MUST "
            "reference a concrete fact pulled from the research data (e.g. "
            "'Hired 12 DevOps engineers in June' or 'Pricing page mentions a "
            "new Enterprise tier launched last quarter'). Generic bullets "
            "like 'growing company' or 'good fit' are not acceptable."
        ),
        min_length=1,
    )
    recommended_action: Literal["call", "email", "wait", "follow_up"] = Field(
        description=(
            "Next-step recommendation. 'email' = send the generated outreach "
            "draft now; 'call' = the opportunity is hot enough to pick up the "
            "phone; 'follow_up' = real signals but timing is off, schedule a "
            "2-week check-in; 'wait' = insufficient signal or clear in-market "
            "status, revisit later."
        )
    )
    icp_fit: Optional[str] = Field(
        default=None,
        description=(
            "One-line assessment of how the company fits the buyer's ICP "
            "(industry/size/region/product). Null when no ICP was provided."
        ),
    )


class OutreachEmail(BaseModel):
    subject: str = Field(
        description="Short, specific email subject line. No emoji, no ALL CAPS."
    )
    body: str = Field(
        description=(
            "Short (3-6 paragraph) outreach email body in plain text, first "
            "person. MUST cite at least one specific thing the agent learned "
            "about the prospect — do not send generic 'I love your product' "
            "copy. End with a single, low-friction call to action."
        )
    )
    tone: str = Field(
        description=(
            "A 1-2 word description of the tone used, e.g. 'executive concise', "
            "'friendly product-led', 'warm consultative'."
        )
    )
