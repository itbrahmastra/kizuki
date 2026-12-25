import { useState } from 'react';
import { Check, Copy, Download, ArrowRight } from 'lucide-react';
import {
  UPGRADED_ADK_PYTHON,
  UPGRADED_WORKFLOW_JSON,
  WORKFLOW_UPGRADES,
} from '../shared/workflowSpec.ts';
import { downloadTextFile } from '../utils/formatting.ts';

const GRAPH_STAGES: Array<{ title: string; nodes: string[] }> = [
  { title: 'Parallel Scouts', nodes: ['net_sec_scout', 'ai_quantum_scout'] },
  { title: 'Synthesis', nodes: ['join_scouts', 'top10_curator'] },
  { title: 'Editorial', nodes: ['linkedin_drafter', 'preview_generator'] },
  { title: 'Review Gate', nodes: ['review_and_schedule_hitl', 'approval_router'] },
  { title: 'Dispatch', nodes: ['linkedin_publisher', 'publish_cancelled_summary'] },
];

export function WorkflowCodeView() {
  const [activeCodeTab, setActiveCodeTab] = useState<'python' | 'json'>('python');
  const [copied, setCopied] = useState(false);

  const jsonString = JSON.stringify(UPGRADED_WORKFLOW_JSON, null, 2);
  const currentCode = activeCodeTab === 'python' ? UPGRADED_ADK_PYTHON : jsonString;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked
    }
  };

  const handleDownload = () => {
    if (activeCodeTab === 'python') {
      downloadTextFile(
        'tech_research_linkedin_publisher_f87c.py',
        UPGRADED_ADK_PYTHON,
        'text/x-python',
      );
    } else {
      downloadTextFile(
        'tech_research_linkedin_publisher_f87c.json',
        jsonString,
        'application/json',
      );
    }
  };

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <div className="space-y-1">
          <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-900">
            Upgraded workflow definition
          </h1>
          <p className="text-sm text-slate-600 max-w-2xl leading-relaxed">
            Your original <span className="font-mono text-xs text-slate-800">tech_research_linkedin_publisher_f87c</span>{' '}
            flow upgraded with live Google Search grounding, a structured human approval schema, a
            fail-safe router, and real LinkedIn OAuth 2.0 publishing.
          </p>
        </div>

        {/* Clean visual topology */}
        <div className="bg-white border border-slate-200 rounded-xl p-6 overflow-x-auto">
          <div className="min-w-[780px] flex items-stretch gap-3">
            {GRAPH_STAGES.map((stage, idx) => (
              <div key={stage.title} className="flex items-center gap-3 flex-1 min-w-0">
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="text-xs font-medium text-slate-500">{stage.title}</div>
                  <div className="space-y-2">
                    {stage.nodes.map((nodeId) => (
                      <div
                        key={nodeId}
                        className={`px-3 py-2.5 rounded-lg border text-xs font-mono truncate ${
                          nodeId === 'review_and_schedule_hitl' || nodeId === 'approval_router'
                            ? 'bg-[#0A66C2]/5 border-[#0A66C2]/30 text-[#0A66C2]'
                            : nodeId === 'publish_cancelled_summary'
                              ? 'bg-slate-50 border-slate-200 text-slate-600'
                              : 'bg-slate-50 border-slate-200 text-slate-900'
                        }`}
                      >
                        {nodeId}
                      </div>
                    ))}
                  </div>
                </div>
                {idx < GRAPH_STAGES.length - 1 && (
                  <ArrowRight className="w-4 h-4 text-slate-300 shrink-0 mt-5" />
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* What we upgraded */}
      <section className="space-y-3">
        <h2 className="font-serif text-xl font-semibold text-slate-900">
          Key improvements over your draft workflow
        </h2>
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                <th className="py-3 px-4 w-[24%]">Node</th>
                <th className="py-3 px-4 w-[32%]">Original gap</th>
                <th className="py-3 px-4">Applied upgrade</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {WORKFLOW_UPGRADES.map((item) => (
                <tr key={item.node} className="align-top">
                  <td className="py-3.5 px-4 font-mono text-xs text-slate-900">{item.node}</td>
                  <td className="py-3.5 px-4 text-slate-600 text-[13px] leading-relaxed">
                    {item.issue}
                  </td>
                  <td className="py-3.5 px-4 text-slate-800 text-[13px] leading-relaxed">
                    {item.fix}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Code Export */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setActiveCodeTab('python');
                setCopied(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeCodeTab === 'python'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Google ADK 2.0 Python
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveCodeTab('json');
                setCopied(false);
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                activeCodeTab === 'json'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Workflow JSON
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy code'}
            </button>
            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0A66C2] hover:bg-[#004182] rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Download {activeCodeTab === 'python' ? '.py' : '.json'}
            </button>
          </div>
        </div>

        <div className="bg-[#0F172A] rounded-xl overflow-hidden border border-slate-800">
          <pre className="p-5 overflow-x-auto text-xs font-mono leading-relaxed text-slate-100 max-h-[540px] overflow-y-auto">
            <code>{currentCode}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
