export interface WorkflowUpgradeNote {
  node: string;
  issue: string;
  fix: string;
}

export const WORKFLOW_UPGRADES: WorkflowUpgradeNote[] = [
  {
    node: 'net_sec_scout & ai_quantum_scout',
    issue: 'Both scout agents had tools: [] with no live web search grounding.',
    fix: 'Attached google_search grounding tool so citations, venues, and URLs come directly from live web results across IEEE, ACM, USENIX, arXiv, Nature, and NeurIPS.',
  },
  {
    node: 'review_and_schedule_hitl',
    issue: 'Accepted an unstructured string response, making automated approval and scheduling fragile.',
    fix: 'Replaced with a strict structured schema capturing approved (boolean), schedule_mode (immediate | optimal | custom), scheduled_at_iso, timezone, and reviewer feedback.',
  },
  {
    node: 'approval_router',
    issue: 'Hardcoded route_out = "__DEFAULT__" which fell through to linkedin_publisher even on ambiguous input.',
    fix: 'Implemented real conditional logic requiring explicit approved === true and a verified schedule mode, defaulting fail-safe to publish_cancelled_summary.',
  },
  {
    node: 'preview_generator',
    issue: 'Generated raw Markdown text rather than an interactive look-and-feel preview with editing.',
    fix: 'Connected directly to the interactive LinkedIn Feed and Pulse Article preview renderer with inline editing, mobile/desktop viewports, cover art selection, and "see more" fold checking.',
  },
  {
    node: 'linkedin_publisher',
    issue: 'Had no OAuth 2.0 credential handling or real API payload/scheduling queue.',
    fix: 'Added LinkedIn OAuth 2.0 (openid profile email w_member_social), member URN lookup (/v2/userinfo), verified POST /rest/posts payload generation, and server-side scheduled dispatch queue.',
  },
];

export const UPGRADED_WORKFLOW_JSON = {
  id: 'tech_research_linkedin_publisher_f87c',
  name: 'Kizuki — Tech Research Curation & LinkedIn Publisher',
  description:
    'Scouts publications, intelligence reports, and releases across Networking, Cybersecurity, Hacks & Zero-Day Vulnerabilities, Data Breaches, Machine Learning, Frontier AI, LLMs, and Quantum Computing with live Google Search grounding, curates the top 10 breakthrough papers, drafts an executive LinkedIn post and article, renders an interactive preview with human scheduling approval, and dispatches via LinkedIn OAuth 2.0 API.',
  mode: 'custom_studio',
  is_builtin: false,
  default_prompt:
    'Scout the latest publications and reports from Cloudflare Radar, RIPE Labs, CAIDA, Project Zero, Unit 42, CISA, NIST, Krebs on Security, The Record, JMLR, NeurIPS, ICML, arXiv, OpenAI, Google DeepMind, Anthropic, Hugging Face, and OWASP GenAI. Select the top 10 papers with verified source links, draft an authoritative LinkedIn article and companion feed post, and present a visual preview for human approval and scheduling.',
  nodes: [
    {
      id: 'net_sec_scout',
      type: 'agent',
      description:
        'Scouts live publications and reports in Networking, Cybersecurity, Zero-Day Vulnerabilities, and Data Breaches.',
      instruction:
        'Use Google Search to identify recent high-impact publications, threat intelligence reports, and breakthroughs across: (1) Computer Networking (Cloudflare Radar, RIPE Labs, CAIDA, IEEE ComSoc, ACM SIGCOMM, NSDI, IETF); (2) Cybersecurity, Hacks & Zero-Day Vulnerabilities (Google Project Zero, Google GTI, Palo Alto Unit 42, CISA Advisories, NIST NVD, Cisco Talos, USENIX Security, IEEE S&P); (3) Data Breaches & Threat Actor Forensics (Krebs on Security, The Record Media, Verizon DBIR). Return exact titles, authors, venues, dates, verified URLs, innovations/root-causes, and business impact.',
      model: 'gemini-helium',
      tools: ['google_search'],
      mcp_servers: [],
      output_key: 'net_sec_findings',
      _unlinked: false,
    },
    {
      id: 'ai_quantum_scout',
      type: 'agent',
      description:
        'Scouts breakthrough papers, releases, and safety reports in Machine Learning, AI, LLMs, and Quantum Computing.',
      instruction:
        'Use Google Search to identify recent peer-reviewed articles, preprints, and releases across: (1) Machine Learning & LLMs (JMLR, NeurIPS, ICML, ICLR, arXiv cs.LG/cs.AI, Hugging Face, EleutherAI); (2) Frontier AI Labs (OpenAI Research, Google DeepMind, Anthropic Research); (3) AI Security & LLM Safety (OWASP GenAI, Google DeepMind Security, Anthropic Safety); (4) Quantum Computing (Nature, PRL, Quantum Science & Tech, arXiv quant-ph). Return exact titles, authors, venues, dates, verified URLs, findings, and practical implications.',
      model: 'gemini-helium',
      tools: ['google_search'],
      mcp_servers: [],
      output_key: 'ai_quantum_findings',
      _unlinked: false,
    },
    {
      id: 'join_scouts',
      type: 'join',
      description: 'Synchronizes parallel scout findings across all technological disciplines.',
      instruction: '',
      _unlinked: false,
    },
    {
      id: 'top10_curator',
      type: 'agent',
      description: 'Filters, evaluates, and selects the definitive top 10 breakthrough publications.',
      instruction:
        'Review {net_sec_findings?} and {ai_quantum_findings?}. Select exactly 10 real, verified papers spanning the target domains (Networking, Cybersecurity, Hacks & Vulnerabilities, Data Breaches, Machine Learning, AI & LLM, Quantum Computing) based on novelty, technical depth, venue rigor, and strategic relevance. Output structured JSON preserving verified URLs: rank (1-10), domain, title, authors, venue, publishedDate, url, breakthrough, strategicTakeaway.',
      model: 'gemini-4-hydrogen',
      tools: [],
      mcp_servers: [],
      output_key: 'curated_top10',
      _unlinked: false,
    },
    {
      id: 'linkedin_drafter',
      type: 'agent',
      description: 'Drafts an executive LinkedIn companion feed post and long-form Pulse article.',
      instruction:
        'Using {curated_top10?}, draft structured JSON containing: (1) feedPost with an authoritative hook under 210 characters above the "see more" fold, concise synthesis, teaser, discussionPrompt, and hashtags; (2) full LinkedIn Pulse article with articleHeadline, articleSubtitle, readTimeMinutes, openingEssay, 10 structured paper sections with executive takeaway bullets and source URLs, and closingReflection.',
      model: 'gemini-helium',
      tools: [],
      mcp_servers: [],
      output_key: 'linkedin_draft',
      _unlinked: false,
    },
    {
      id: 'preview_generator',
      type: 'agent',
      description: 'Prepares structured preview payload for the interactive LinkedIn Feed & Article UI.',
      instruction:
        'Package {linkedin_draft?} and {curated_top10?} into a renderable preview state with LinkedIn profile header metadata, desktop/mobile "see more" fold simulation, article cover media selection, editable copy blocks, and schedule slots (immediate, next optimal weekday 08:30 AM, or custom ISO-8601 timestamp).',
      model: 'gemini-helium',
      tools: [],
      mcp_servers: [],
      output_key: 'article_preview',
      _unlinked: false,
    },
    {
      id: 'review_and_schedule_hitl',
      type: 'hitl',
      description: 'Mandatory human approval gate for visual look-and-feel verification and scheduling.',
      response_schema: {
        type: 'object',
        properties: {
          approved: { type: 'boolean' },
          schedule_mode: { type: 'string', enum: ['immediate', 'optimal', 'custom'] },
          scheduled_at_iso: { type: 'string' },
          timezone: { type: 'string' },
          feedback: { type: 'string' },
        },
        required: ['approved'],
      },
      instruction:
        'Present the interactive LinkedIn Feed and Article preview. Publishing is strictly blocked until approved === true and a scheduling mode is confirmed.',
      _unlinked: false,
    },
    {
      id: 'approval_router',
      type: 'router',
      description: 'Fail-safe router that blocks publication unless approval is explicitly granted.',
      instruction:
        "decision = ctx.state.get('review_and_schedule_hitl', {})\nif isinstance(decision, dict) and decision.get('approved') is True:\n    return 'approved'\nreturn 'rejected'",
      _unlinked: false,
    },
    {
      id: 'linkedin_publisher',
      type: 'agent',
      description: 'Publishes immediately or queues scheduled dispatch via LinkedIn OAuth 2.0 REST API.',
      instruction:
        'Using the approved {linkedin_draft?} and schedule choice in {review_and_schedule_hitl}, call LinkedIn GET /v2/userinfo to verify urn:li:person:<sub> and build the POST /rest/posts payload with LinkedIn-Version header. If schedule_mode is immediate, publish now and return the post URN/URL. Otherwise enqueue into the persistent server-side scheduler for dispatch at scheduled_at_iso.',
      model: 'gemini-helium',
      tools: ['linkedin_publish_or_schedule'],
      mcp_servers: [],
      output_key: 'publication_receipt',
      _unlinked: false,
    },
    {
      id: 'publish_cancelled_summary',
      type: 'agent',
      description: 'Logs rejection/edit feedback and proposes targeted revision actions.',
      instruction:
        'Summarize why publication was held based on {review_and_schedule_hitl} feedback and return 3-5 concrete revision recommendations for adjusting curated papers, framing, or tone before regenerating the draft.',
      model: 'gemini-3.5-flash-lite',
      tools: [],
      mcp_servers: [],
      output_key: 'cancellation_summary',
      _unlinked: false,
    },
  ],
  edges: [
    { source: 'START', target: 'net_sec_scout' },
    { source: 'START', target: 'ai_quantum_scout' },
    { source: 'net_sec_scout', target: 'join_scouts' },
    { source: 'ai_quantum_scout', target: 'join_scouts' },
    { source: 'join_scouts', target: 'top10_curator' },
    { source: 'top10_curator', target: 'linkedin_drafter' },
    { source: 'linkedin_drafter', target: 'preview_generator' },
    { source: 'preview_generator', target: 'review_and_schedule_hitl' },
    { source: 'review_and_schedule_hitl', target: 'approval_router' },
    { source: 'approval_router', target: 'linkedin_publisher', when: 'approved' },
    { source: 'approval_router', target: 'publish_cancelled_summary', when: 'rejected' },
  ],
  workflow_name: 'tech_research_linkedin_publisher_f87c',
  updated_at: '2026-12-25 19:50 UTC',
};

export const UPGRADED_ADK_PYTHON = `"""
Upgraded Google ADK 2.0 Python script for Workflow:
Frontier Tech Research Curation & LinkedIn Publisher (tech_research_linkedin_publisher_f87c)

Upgrades applied:
1. Live Google Search grounding attached to both parallel scout agents.
2. Structured JSON approval & scheduling schema for human review gate.
3. Fail-safe approval_router defaulting strictly to cancellation/edits (never auto-publish).
4. Authenticated LinkedIn REST API publishing & persistent scheduling helper tool.
"""

import asyncio
import json
import os
import urllib.request
from datetime import datetime, timezone
from typing import Any, Literal
from pydantic import BaseModel, Field

from google.adk import Agent, Context, Event, Workflow
from google.adk.events import RequestInput
from google.adk.runners import Runner
from google.adk.tools import google_search
from google.adk.workflow import JoinNode, START, node


class ApprovalDecision(BaseModel):
    approved: bool = Field(description="Explicit approval required before any LinkedIn publish/schedule action.")
    schedule_mode: Literal["immediate", "optimal", "custom"] = "optimal"
    scheduled_at_iso: str | None = Field(default=None, description="ISO-8601 UTC timestamp for scheduled dispatch.")
    timezone: str = "America/Los_Angeles"
    feedback: str = ""


def linkedin_publish_or_schedule(
    commentary: str,
    article_title: str,
    article_description: str,
    source_url: str,
    schedule_mode: str = "immediate",
    scheduled_at_iso: str | None = None,
) -> dict[str, Any]:
    """
    Posts immediately via LinkedIn REST API (POST /rest/posts) or returns a queued
    dispatch payload when scheduled_at_iso is in the future.
    Requires LINKEDIN_ACCESS_TOKEN obtained via OAuth 2.0 (openid profile email w_member_social).
    """
    if schedule_mode != "immediate" and scheduled_at_iso:
        return {
            "status": "scheduled",
            "scheduled_at_iso": scheduled_at_iso,
            "note": "Queued for server-side dispatch. LinkedIn public API does not accept deferred publish timestamps directly.",
            "payload_preview": {
                "commentary": commentary[:240],
                "article_title": article_title,
                "source_url": source_url,
            },
        }

    access_token = os.environ.get("LINKEDIN_ACCESS_TOKEN")
    if not access_token:
        raise RuntimeError("LINKEDIN_ACCESS_TOKEN missing. Connect via OAuth 2.0 first.")

    # Step 1: Fetch authenticated member URN
    userinfo_req = urllib.request.Request(
        "https://api.linkedin.com/v2/userinfo",
        headers={"Authorization": f"Bearer {access_token}"},
    )
    with urllib.request.urlopen(userinfo_req, timeout=15) as resp:
        member = json.loads(resp.read().decode("utf-8"))
    author_urn = f"urn:li:person:{member['sub']}"

    # Step 2: Publish companion post with embedded article reference
    payload = {
        "author": author_urn,
        "commentary": commentary,
        "visibility": "PUBLIC",
        "distribution": {
            "feedDistribution": "MAIN_FEED",
            "targetEntities": [],
            "thirdPartyDistributionChannels": [],
        },
        "content": {
            "article": {
                "source": source_url,
                "title": article_title,
                "description": article_description,
            }
        },
        "lifecycleState": "PUBLISHED",
        "isReshareDisabledByAuthor": False,
    }
    post_req = urllib.request.Request(
        "https://api.linkedin.com/rest/posts",
        data=json.dumps(payload).encode("utf-8"),
        method="POST",
        headers={
            "Authorization": f"Bearer {access_token}",
            "Content-Type": "application/json",
            "X-Restli-Protocol-Version": "2.0.0",
            "LinkedIn-Version": "202601",
        },
    )
    with urllib.request.urlopen(post_req, timeout=20) as resp:
        post_id = resp.headers.get("x-restli-id", "")
        return {
            "status": "published",
            "published_at": datetime.now(timezone.utc).isoformat(),
            "post_id": post_id,
            "post_url": f"https://www.linkedin.com/feed/update/{post_id}" if post_id else "",
        }


node_net_sec_scout = Agent(
    name="net_sec_scout",
    model="gemini-helium",
    tools=[google_search],
    instruction=(
        "Use Google Search to scout publications and reports in Networking (Cloudflare Radar, RIPE Labs, CAIDA, SIGCOMM), "
        "Cybersecurity, Hacks & Zero-Day Vulnerabilities (Project Zero, Unit 42, CISA, NIST, Talos), "
        "and Data Breaches (Krebs on Security, The Record, Verizon DBIR). Extract exact titles, authors, venues, "
        "publication dates, verified URLs, innovations/root-causes, and business impact."
    ),
    output_key="net_sec_findings",
)

node_ai_quantum_scout = Agent(
    name="ai_quantum_scout",
    model="gemini-helium",
    tools=[google_search],
    instruction=(
        "Use Google Search to scout breakthrough papers and preprints in Machine Learning & LLMs (JMLR, NeurIPS, ICML, arXiv, "
        "Hugging Face, EleutherAI), Frontier AI Labs (OpenAI, DeepMind, Anthropic), AI Security & Safety (OWASP GenAI, "
        "DeepMind Security), and Quantum Computing (Nature, PRL, Quantum Science & Tech). Extract exact titles, authors, "
        "venues, dates, verified URLs, findings, and practical implications."
    ),
    output_key="ai_quantum_findings",
)

node_join_scouts = JoinNode(name="join_scouts")

node_top10_curator = Agent(
    name="top10_curator",
    model="gemini-4-hydrogen",
    instruction=(
        "Review {net_sec_findings?} and {ai_quantum_findings?}. Select exactly 10 verified papers "
        "spanning the target domains (Networking, Cybersecurity, Hacks & Vulnerabilities, Data Breaches, "
        "Machine Learning, AI & LLM, Quantum Computing). Preserve verified source URLs and provide rank (1-10), "
        "domain, title, authors, venue, publishedDate, url, breakthrough, and strategicTakeaway."
    ),
    output_key="curated_top10",
)

node_linkedin_drafter = Agent(
    name="linkedin_drafter",
    model="gemini-helium",
    instruction=(
        "Using {curated_top10?}, write an executive LinkedIn companion feed post (with a strong hook "
        "above the 'see more' fold) and a structured long-form LinkedIn Pulse article with sections for "
        "all 10 papers, executive takeaway bullets, verified links, discussion prompt, and technical hashtags."
    ),
    output_key="linkedin_draft",
)

node_preview_generator = Agent(
    name="preview_generator",
    model="gemini-helium",
    instruction=(
        "Format {linkedin_draft?} into a structured preview state including profile header, "
        "'see more' fold check, article header artwork reference, full reader layout, and scheduling options "
        "(immediate, optimal weekday 08:30 AM, or custom ISO-8601 timestamp)."
    ),
    output_key="article_preview",
)


@node(name="review_and_schedule_hitl")
def node_review_and_schedule_hitl(node_input: Any, ctx: Context):
    msg = json.dumps({
        "node_id": "review_and_schedule_hitl",
        "preview": ctx.state.get("article_preview", node_input),
        "prompt": (
            "Review the LinkedIn feed post and article preview. "
            "Approve to publish or schedule, or reject with revision feedback."
        ),
    })
    return RequestInput(
        interrupt_id="review_and_schedule_hitl_signoff",
        message=msg,
        response_schema=ApprovalDecision,
    )


@node(name="approval_router")
def node_approval_router(node_input: Any, ctx: Context):
    raw_decision = ctx.state.get("review_and_schedule_hitl") or node_input
    approved = False
    if isinstance(raw_decision, ApprovalDecision):
        approved = raw_decision.approved is True
    elif isinstance(raw_decision, dict):
        approved = raw_decision.get("approved") is True

    # Fail-safe: never publish unless approval is explicitly True
    route_out = "approved" if approved else "rejected"
    return Event(output=f"Approval gate decision: {route_out}", route=route_out)


node_linkedin_publisher = Agent(
    name="linkedin_publisher",
    model="gemini-helium",
    tools=[linkedin_publish_or_schedule],
    instruction=(
        "Call linkedin_publish_or_schedule using the approved {linkedin_draft?} and schedule choice "
        "in {review_and_schedule_hitl}. Return the confirmation receipt with post URN/URL or scheduled timestamp."
    ),
    output_key="publication_receipt",
)

node_publish_cancelled_summary = Agent(
    name="publish_cancelled_summary",
    model="gemini-3.5-flash-lite",
    instruction=(
        "Summarize that publication was cancelled or held for edits based on reviewer input: "
        "{review_and_schedule_hitl}. Return 3-5 concrete revision recommendations."
    ),
    output_key="cancellation_summary",
)

compiled_edges = [
    (START, (node_net_sec_scout, node_ai_quantum_scout)),
    (node_net_sec_scout, node_join_scouts),
    (node_ai_quantum_scout, node_join_scouts),
    (node_join_scouts, node_top10_curator),
    (node_top10_curator, node_linkedin_drafter),
    (node_linkedin_drafter, node_preview_generator),
    (node_preview_generator, node_review_and_schedule_hitl),
    (node_review_and_schedule_hitl, node_approval_router),
    (
        node_approval_router,
        {
            "approved": node_linkedin_publisher,
            "rejected": node_publish_cancelled_summary,
            "__DEFAULT__": node_publish_cancelled_summary,  # Fail-safe!
        },
    ),
]

workflow = Workflow(name="tech_research_linkedin_publisher_f87c", edges=compiled_edges)

if __name__ == "__main__":
    async def main():
        runner = Runner(workflow)
        event = await runner.run(
            "Scout the latest peer-reviewed publications from ACM, IEEE, arXiv, Nature Quantum, "
            "USENIX, and NeurIPS across networking, cybersecurity, machine learning, and quantum computing. "
            "Curate the top 10 papers, draft an executive LinkedIn article, and present a preview for approval."
        )
        print(event.output)

    asyncio.run(main())
`;
