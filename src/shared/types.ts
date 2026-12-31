export type DomainKey =
  | 'Networking'
  | 'Cybersecurity'
  | 'Hacks & Vulnerabilities'
  | 'Data Breaches'
  | 'Machine Learning'
  | 'AI & LLM'
  | 'Quantum Computing'
  | 'Medical & Healthcare AI'
  | 'Robotics & Autonomous Systems'
  | 'Privacy & Digital Rights'
  | 'Distributed Systems & IT';

export type WorkflowNodeId =
  | 'net_sec_scout'
  | 'ai_quantum_scout'
  | 'join_scouts'
  | 'top10_curator'
  | 'linkedin_drafter'
  | 'preview_generator'
  | 'review_and_schedule_hitl'
  | 'approval_router'
  | 'linkedin_publisher'
  | 'publish_cancelled_summary';

export type NodeStatus = 'idle' | 'running' | 'completed' | 'waiting' | 'skipped' | 'error';

export interface WorkflowNodeProgress {
  id: WorkflowNodeId;
  label: string;
  status: NodeStatus;
  detail?: string;
  updatedAt?: string;
}

export interface ScoutSource {
  title: string;
  url: string;
  domain?: DomainKey | string;
}

export interface PaperItem {
  rank: number;
  domain: DomainKey;
  title: string;
  authors: string;
  venue: string;
  publishedDate: string;
  url: string;
  breakthrough: string;
  strategicTakeaway: string;
}

export interface ArticleSection {
  rank: number;
  domain: DomainKey;
  heading: string;
  citationLine: string;
  url: string;
  summary: string;
  takeaways: string[];
}

export interface LinkedInDraft {
  feedPost: string;
  articleHeadline: string;
  articleSubtitle: string;
  readTimeMinutes: number;
  openingEssay: string;
  sections: ArticleSection[];
  closingReflection: string;
  discussionPrompt: string;
  hashtags: string[];
  coverImageUrl: string;
}

export type ScheduleMode = 'immediate' | 'optimal' | 'custom';

export interface AuthorProfile {
  name: string;
  headline: string;
  followersLabel: string;
  avatarUrl: string;
  isLinkedInConnected: boolean;
  email?: string;
}

export interface LinkedInAuthStatus {
  configured: boolean;
  connected: boolean;
  profile: {
    sub: string;
    name: string;
    email?: string;
    picture?: string;
  } | null;
  redirectUri: string;
}

export type PodcastEngine = 'kokoro' | 'edge-tts';
export type PodcastEmotion = 'skeptical' | 'excited' | 'thoughtful' | 'astonished' | 'urgent';
export type PodcastPacing = 'fast' | 'normal' | 'slow';

export interface PodcastDialogueTurn {
  id: string;
  speaker: 'Alex' | 'Sam';
  text: string;
  voice: string;
  paperRank?: number;
  emotion?: PodcastEmotion;
  pacing?: PodcastPacing;
  startTime: number;
  duration: number;
}

export interface PodcastEpisode {
  id: string;
  runId: string;
  topic?: string;
  title: string;
  subtitle: string;
  audioUrl: string;
  durationSeconds: number;
  engine: PodcastEngine;
  alexVoice: string;
  samVoice: string;
  createdAt: string;
  dialogue: PodcastDialogueTurn[];
  showNotes: string;
}

export interface CancellationFeedback {
  reason: string;
  summary: string;
  recommendations: string[];
  createdAt: string;
}

export type PublicationStatus =
  | 'scheduled'
  | 'published'
  | 'ready_manual'
  | 'failed'
  | 'cancelled';

export interface ScheduledPost {
  id: string;
  runId: string;
  status: PublicationStatus;
  scheduleMode: ScheduleMode;
  scheduledAtIso: string;
  timezone: string;
  createdAt: string;
  publishedAt?: string;
  authorName: string;
  draft: LinkedInDraft;
  topPaperUrl: string;
  linkedInPostId?: string;
  linkedInPostUrl?: string;
  apiPayload: Record<string, unknown>;
  errorMessage?: string;
  cancellation?: CancellationFeedback;
}

export interface WorkflowRun {
  id: string;
  createdAt: string;
  timeframe: string;
  focusPrompt: string;
  tone: string;
  sources: ScoutSource[];
  papers: PaperItem[];
  draft: LinkedInDraft;
  status: 'awaiting_review' | 'approved' | 'rejected';
  cancellation?: CancellationFeedback;
  revisionCount: number;
}

export interface CoverOption {
  id: string;
  label: string;
  url: string;
}

export const COVER_OPTIONS: CoverOption[] = [
  {
    id: 'convergence',
    label: 'Convergence Monograph',
    url: '/src/assets/images/article_cover_convergence_1798228132916.jpg',
  },
  {
    id: 'quantum',
    label: 'Quantum Cryostat',
    url: '/src/assets/images/article_cover_quantum_1798228134697.jpg',
  },
  {
    id: 'network',
    label: 'Optical Fabric',
    url: '/src/assets/images/article_cover_network_1798228135538.jpg',
  },
];

export const DEFAULT_AVATAR_URL = '/src/assets/images/author_avatar_default_1798228136398.jpg';

export type SourceTopic =
  | 'Networking'
  | 'Security'
  | 'Hacks & Vulnerabilities'
  | 'Data Breaches'
  | 'Machine Learning'
  | 'AI'
  | 'LLM & AI Security'
  | 'Quantum Computing'
  | 'Medical & Healthcare AI'
  | 'Robotics & Autonomous Systems'
  | 'Privacy & Digital Rights'
  | 'Distributed Systems & IT';

export type ScoutGroup = 'net_sec' | 'ai_quantum';

export interface ResearchSource {
  id: string;
  name: string;
  url: string;
  topic: SourceTopic;
  scoutGroup: ScoutGroup;
  focus: string;
  enabled: boolean;
  isCustom?: boolean;
}

export const SOURCE_TOPICS: SourceTopic[] = [
  'Networking',
  'Security',
  'Hacks & Vulnerabilities',
  'Data Breaches',
  'Machine Learning',
  'AI',
  'LLM & AI Security',
  'Quantum Computing',
  'Medical & Healthcare AI',
  'Robotics & Autonomous Systems',
  'Privacy & Digital Rights',
  'Distributed Systems & IT',
];

export const DEFAULT_RESEARCH_SOURCES: ResearchSource[] = [
  // Networking
  {
    id: 'src_cloudflare_radar',
    name: 'Cloudflare Radar',
    url: 'https://radar.cloudflare.com/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Internet traffic, BGP routing, outages, and protocol adoption',
    enabled: true,
  },
  {
    id: 'src_ripe_labs',
    name: 'RIPE Labs',
    url: 'https://labs.ripe.net/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Internet routing, RPKI, BGP security, and network measurements',
    enabled: true,
  },
  {
    id: 'src_caida',
    name: 'CAIDA',
    url: 'https://www.caida.org/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Internet topology, autonomous systems, and measurement research',
    enabled: true,
  },
  {
    id: 'src_acm_sigcomm',
    name: 'ACM SIGCOMM',
    url: 'https://www.sigcomm.org/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Peer-reviewed networking systems, terabit fabrics, and optical interconnects',
    enabled: true,
  },
  {
    id: 'src_ieee_comsoc',
    name: 'IEEE ComSoc',
    url: 'https://www.comsoc.org/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Communications engineering, SRv6, 6G, and optical transport standards',
    enabled: true,
  },

  // Security
  {
    id: 'src_google_gti',
    name: 'Google Threat Intelligence',
    url: 'https://cloud.google.com/security/threat-intelligence',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Threat actor campaigns, nation-state intelligence, and cloud defense',
    enabled: true,
  },
  {
    id: 'src_cisco_talos',
    name: 'Cisco Talos',
    url: 'https://blog.talosintelligence.com/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Malware research, emerging threats, and vulnerability disclosures',
    enabled: true,
  },
  {
    id: 'src_microsoft_security',
    name: 'Microsoft Security',
    url: 'https://www.microsoft.com/en-us/security/blog/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Zero-trust architecture, identity attacks, and threat intelligence',
    enabled: true,
  },
  {
    id: 'src_usenix_security',
    name: 'USENIX Security',
    url: 'https://www.usenix.org/conferences/byname/108',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Peer-reviewed systems security, cryptography, and privacy research',
    enabled: true,
  },

  // Hacks & Vulnerabilities
  {
    id: 'src_project_zero',
    name: 'Google Project Zero',
    url: 'https://googleprojectzero.blogspot.com/',
    topic: 'Hacks & Vulnerabilities',
    scoutGroup: 'net_sec',
    focus: 'Zero-day vulnerability research and exploit mitigation analysis',
    enabled: true,
  },
  {
    id: 'src_unit_42',
    name: 'Palo Alto Unit 42',
    url: 'https://unit42.paloaltonetworks.com/',
    topic: 'Hacks & Vulnerabilities',
    scoutGroup: 'net_sec',
    focus: 'Active exploits, cloud threat research, and ransomware tactics',
    enabled: true,
  },
  {
    id: 'src_cisa',
    name: 'CISA',
    url: 'https://www.cisa.gov/news-events/cybersecurity-advisories',
    topic: 'Hacks & Vulnerabilities',
    scoutGroup: 'net_sec',
    focus: 'Known Exploited Vulnerabilities (KEV) and federal advisories',
    enabled: true,
  },
  {
    id: 'src_nist',
    name: 'NIST Cybersecurity',
    url: 'https://csrc.nist.gov/',
    topic: 'Hacks & Vulnerabilities',
    scoutGroup: 'net_sec',
    focus: 'Post-quantum cryptography (PQC) standards, NVD, and frameworks',
    enabled: true,
  },

  // Data Breaches
  {
    id: 'src_krebs',
    name: 'Krebs on Security',
    url: 'https://krebsonsecurity.com/',
    topic: 'Data Breaches',
    scoutGroup: 'net_sec',
    focus: 'Investigative reporting on breaches, cybercrime, and fraud',
    enabled: true,
  },
  {
    id: 'src_the_record',
    name: 'The Record',
    url: 'https://therecord.media/',
    topic: 'Data Breaches',
    scoutGroup: 'net_sec',
    focus: 'Global cyber incidents, ransomware disclosures, and policy',
    enabled: true,
  },
  {
    id: 'src_verizon_dbir',
    name: 'Verizon DBIR',
    url: 'https://www.verizon.com/business/resources/reports/dbir/',
    topic: 'Data Breaches',
    scoutGroup: 'net_sec',
    focus: 'Annual empirical Data Breach Investigations Report',
    enabled: true,
  },

  // Machine Learning
  {
    id: 'src_jmlr',
    name: 'JMLR',
    url: 'https://www.jmlr.org/',
    topic: 'Machine Learning',
    scoutGroup: 'ai_quantum',
    focus: 'Open-access peer-reviewed original machine learning research',
    enabled: true,
  },
  {
    id: 'src_neurips',
    name: 'NeurIPS',
    url: 'https://neurips.cc/',
    topic: 'Machine Learning',
    scoutGroup: 'ai_quantum',
    focus: 'AI and machine learning proceedings and foundational breakthroughs',
    enabled: true,
  },
  {
    id: 'src_icml',
    name: 'ICML',
    url: 'https://icml.cc/',
    topic: 'Machine Learning',
    scoutGroup: 'ai_quantum',
    focus: 'International Conference on Machine Learning peer-reviewed papers',
    enabled: true,
  },

  // AI
  {
    id: 'src_openai_research',
    name: 'OpenAI Research',
    url: 'https://openai.com/research/',
    topic: 'AI',
    scoutGroup: 'ai_quantum',
    focus: 'Frontier AI reasoning models, alignment, and scaling research',
    enabled: true,
  },
  {
    id: 'src_deepmind_research',
    name: 'Google DeepMind',
    url: 'https://deepmind.google/research/',
    topic: 'AI',
    scoutGroup: 'ai_quantum',
    focus: 'AI, reasoning, multimodal models, and scientific discovery',
    enabled: true,
  },
  {
    id: 'src_anthropic_research',
    name: 'Anthropic Research',
    url: 'https://www.anthropic.com/research',
    topic: 'AI',
    scoutGroup: 'ai_quantum',
    focus: 'LLMs, mechanistic interpretability, and AI safety research',
    enabled: true,
  },

  // LLM & AI Security
  {
    id: 'src_huggingface',
    name: 'Hugging Face',
    url: 'https://huggingface.co/',
    topic: 'LLM & AI Security',
    scoutGroup: 'ai_quantum',
    focus: 'Open models, datasets, benchmarks, and LLM releases',
    enabled: true,
  },
  {
    id: 'src_eleutherai',
    name: 'EleutherAI',
    url: 'https://www.eleuther.ai/',
    topic: 'LLM & AI Security',
    scoutGroup: 'ai_quantum',
    focus: 'Open LLM architectures, interpretability, and evaluation research',
    enabled: true,
  },
  {
    id: 'src_arxiv',
    name: 'arXiv',
    url: 'https://arxiv.org/',
    topic: 'LLM & AI Security',
    scoutGroup: 'ai_quantum',
    focus: 'Original AI, ML, LLM, and quantum physics preprints',
    enabled: true,
  },
  {
    id: 'src_owasp_genai',
    name: 'OWASP GenAI',
    url: 'https://genai.owasp.org/',
    topic: 'LLM & AI Security',
    scoutGroup: 'ai_quantum',
    focus: 'LLM vulnerabilities, prompt injection, and AI application security',
    enabled: true,
  },
  {
    id: 'src_deepmind_security',
    name: 'Google DeepMind Security',
    url: 'https://deepmind.google/research/',
    topic: 'LLM & AI Security',
    scoutGroup: 'ai_quantum',
    focus: 'Adversarial AI, model red-teaming, and frontier safety research',
    enabled: true,
  },

  // Quantum Computing
  {
    id: 'src_nature_quantum',
    name: 'Nature & Nature Physics',
    url: 'https://www.nature.com/nphys/',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Topological qubits, fault-tolerant error correction, and quantum physics',
    enabled: true,
  },
  {
    id: 'src_qst',
    name: 'Quantum Science and Technology',
    url: 'https://iopscience.iop.org/journal/2058-9565',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Peer-reviewed qLDPC codes, quantum networking, and hardware',
    enabled: true,
  },

  // --- Verified Intelligence Sources from OPML ---
  // Tier 1: Hacks & Security
  {
    id: 'src_portswigger',
    name: 'PortSwigger Research',
    url: 'https://portswigger.net/research',
    topic: 'Hacks & Vulnerabilities',
    scoutGroup: 'net_sec',
    focus: 'Novel web protocol attack classes, HTTP request smuggling, and prototype pollution',
    enabled: true,
  },
  {
    id: 'src_dfir_report',
    name: 'The DFIR Report',
    url: 'https://thedfirreport.com/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Real-world intrusion forensics, ransomware deployment timelines, and adversary TTPs',
    enabled: true,
  },
  {
    id: 'src_bleepingcomputer',
    name: 'BleepingComputer',
    url: 'https://www.bleepingcomputer.com/',
    topic: 'Data Breaches',
    scoutGroup: 'net_sec',
    focus: 'Breaking enterprise data breaches, ransomware disclosures, and cyber incidents',
    enabled: true,
  },
  {
    id: 'src_apnic_blog',
    name: 'APNIC Blog',
    url: 'https://blog.apnic.net/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Global internet routing health, BGP route leaks, IPv6, and DNS measurements',
    enabled: true,
  },
  {
    id: 'src_cncf',
    name: 'Cloud Native Computing Foundation (CNCF)',
    url: 'https://www.cncf.io/',
    topic: 'Networking',
    scoutGroup: 'net_sec',
    focus: 'Distributed systems, eBPF network tracing, Envoy proxies, and service mesh performance',
    enabled: true,
  },

  // Tier 1: AI, LLM & Quantum
  {
    id: 'src_microsoft_research',
    name: 'Microsoft Research',
    url: 'https://www.microsoft.com/en-us/research/',
    topic: 'Machine Learning',
    scoutGroup: 'ai_quantum',
    focus: 'Foundational AI, test-time compute, 1-bit LLMs (BitNet), and tensor systems',
    enabled: true,
  },
  {
    id: 'src_simon_willison',
    name: 'Simon Willison Research',
    url: 'https://simonwillison.net/',
    topic: 'LLM & AI Security',
    scoutGroup: 'ai_quantum',
    focus: 'Prompt injection vulnerabilities, autonomous agent security, and open-weights models',
    enabled: true,
  },
  {
    id: 'src_quanta_magazine',
    name: 'Quanta Magazine',
    url: 'https://www.quantamagazine.org/',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Theoretical computer science, quantum error correction (qLDPC), and mathematical proofs',
    enabled: true,
  },

  // Tier 2: Advanced Security & Systems
  {
    id: 'src_google_security_blog',
    name: 'Google Security Blog',
    url: 'https://security.googleblog.com/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Memory safety transitions (Rust in Linux/Android), post-quantum TLS, and hardware keys',
    enabled: true,
  },
  {
    id: 'src_checkpoint_research',
    name: 'Check Point Research',
    url: 'https://research.checkpoint.com/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Nation-state APT reverse engineering, mobile malware, and cloud vulnerabilities',
    enabled: true,
  },
  {
    id: 'src_google_research',
    name: 'Google Research',
    url: 'https://research.google/',
    topic: 'AI',
    scoutGroup: 'ai_quantum',
    focus: 'Machine intelligence, quantum algorithms, robotics, and algorithmic foundations',
    enabled: true,
  },
  {
    id: 'src_ieee_spectrum',
    name: 'IEEE Spectrum',
    url: 'https://spectrum.ieee.org/',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Semiconductor scaling, high-bandwidth memory (HBM), optical interconnects, and qubits',
    enabled: true,
  },
  {
    id: 'src_mit_tech_review',
    name: 'MIT Technology Review',
    url: 'https://www.technologyreview.com/',
    topic: 'AI',
    scoutGroup: 'ai_quantum',
    focus: 'Frontier AI developments, neurotech, and emerging technology breakthroughs',
    enabled: true,
  },

  // Medical Research & Healthcare AI
  {
    id: 'src_nature_medicine',
    name: 'Nature Medicine',
    url: 'https://www.nature.com/nm/',
    topic: 'Medical & Healthcare AI',
    scoutGroup: 'ai_quantum',
    focus: 'Peer-reviewed clinical AI, biomedical foundation models, and therapeutic breakthroughs',
    enabled: true,
  },
  {
    id: 'src_jmir',
    name: 'Journal of Medical Internet Research (JMIR)',
    url: 'https://www.jmir.org/',
    topic: 'Medical & Healthcare AI',
    scoutGroup: 'ai_quantum',
    focus: 'Digital medicine, clinical generative AI trials, and healthcare informatics',
    enabled: true,
  },

  // --- Robotics & Autonomous Systems ---
  {
    id: 'src_science_robotics',
    name: 'Science Robotics',
    url: 'https://www.science.org/journal/scirobotics',
    topic: 'Robotics & Autonomous Systems',
    scoutGroup: 'ai_quantum',
    focus: 'Humanoid robotics, autonomous locomotion, soft actuators, and surgical robotic systems',
    enabled: true,
  },
  {
    id: 'src_ieee_ral',
    name: 'IEEE Robotics and Automation Letters (RA-L)',
    url: 'https://www.ieee-ras.org/publications/ra-l',
    topic: 'Robotics & Autonomous Systems',
    scoutGroup: 'ai_quantum',
    focus: 'Robot kinematics, visual-inertial SLAM, spatial manipulation, and sensor fusion',
    enabled: true,
  },
  {
    id: 'src_corl',
    name: 'Conference on Robot Learning (CoRL)',
    url: 'https://www.corl.org/',
    topic: 'Robotics & Autonomous Systems',
    scoutGroup: 'ai_quantum',
    focus: 'Reinforcement learning for manipulation, imitation learning, and physical foundation models',
    enabled: true,
  },
  {
    id: 'src_rss',
    name: 'Robotics: Science and Systems (RSS)',
    url: 'https://roboticsconference.org/',
    topic: 'Robotics & Autonomous Systems',
    scoutGroup: 'ai_quantum',
    focus: 'Foundational algorithmic robotics, non-linear dynamics, and multi-robot coordination',
    enabled: true,
  },
  {
    id: 'src_bair',
    name: 'Berkeley AI Research (BAIR)',
    url: 'https://bair.berkeley.edu/blog/',
    topic: 'Robotics & Autonomous Systems',
    scoutGroup: 'ai_quantum',
    focus: 'Vision-language-action (VLA) models, robotic diffusion policies, and embodied AI',
    enabled: true,
  },

  // --- Privacy & Digital Rights ---
  {
    id: 'src_eff_deeplinks',
    name: 'EFF Deeplinks',
    url: 'https://www.eff.org/deeplinks',
    topic: 'Privacy & Digital Rights',
    scoutGroup: 'net_sec',
    focus: 'Digital privacy law, encryption policy, surveillance tech, and biometric safeguards',
    enabled: true,
  },
  {
    id: 'src_citizen_lab',
    name: 'The Citizen Lab',
    url: 'https://citizenlab.ca/',
    topic: 'Privacy & Digital Rights',
    scoutGroup: 'net_sec',
    focus: 'Commercial zero-click spyware forensic investigations, Pegasus, and state surveillance',
    enabled: true,
  },
  {
    id: 'src_schneier',
    name: 'Schneier on Security',
    url: 'https://www.schneier.com/',
    topic: 'Privacy & Digital Rights',
    scoutGroup: 'net_sec',
    focus: 'Applied cryptography analysis, security protocol economics, and intelligence policy',
    enabled: true,
  },
  {
    id: 'src_tor_blog',
    name: 'The Tor Project Blog',
    url: 'https://blog.torproject.org/',
    topic: 'Privacy & Digital Rights',
    scoutGroup: 'net_sec',
    focus: 'Onion routing protocols, traffic analysis defenses, and anti-censorship systems',
    enabled: true,
  },

  // --- Security & Threat Actor Intelligence ---
  {
    id: 'src_troy_hunt',
    name: 'Troy Hunt / Have I Been Pwned',
    url: 'https://www.troyhunt.com/',
    topic: 'Data Breaches',
    scoutGroup: 'net_sec',
    focus: 'Credential stuffing analysis, corporate data dump forensics, and account hygiene',
    enabled: true,
  },
  {
    id: 'src_securelist',
    name: 'Securelist (Kaspersky GReAT)',
    url: 'https://securelist.com/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Nation-state APT reverse engineering, bootkit/firmware rootkits, and SCADA attacks',
    enabled: true,
  },
  {
    id: 'src_dark_reading',
    name: 'Dark Reading',
    url: 'https://www.darkreading.com/',
    topic: 'Security',
    scoutGroup: 'net_sec',
    focus: 'Enterprise vulnerability advisories, cloud misconfigurations, and active exploits',
    enabled: true,
  },
  {
    id: 'src_sans_isc',
    name: 'SANS Internet Storm Center',
    url: 'https://isc.sans.edu/',
    topic: 'Hacks & Vulnerabilities',
    scoutGroup: 'net_sec',
    focus: 'Honeypot telemetry, rapid port exploit spikes, and active packet scanning alerts',
    enabled: true,
  },

  // --- Advanced Medical & Clinical Research ---
  {
    id: 'src_nejm_ai',
    name: 'NEJM AI (New England Journal of Medicine)',
    url: 'https://ai.nejm.org/',
    topic: 'Medical & Healthcare AI',
    scoutGroup: 'ai_quantum',
    focus: 'Rigorous clinical validation of diagnostic foundation models and hospital deployment',
    enabled: true,
  },
  {
    id: 'src_lancet_dh',
    name: 'The Lancet Digital Health',
    url: 'https://www.thelancet.com/journals/landig/',
    topic: 'Medical & Healthcare AI',
    scoutGroup: 'ai_quantum',
    focus: 'Global medical health algorithms, clinical safety metrics, and EHR predictive models',
    enabled: true,
  },
  {
    id: 'src_nature_biotech',
    name: 'Nature Biotechnology',
    url: 'https://www.nature.com/nbt/',
    topic: 'Medical & Healthcare AI',
    scoutGroup: 'ai_quantum',
    focus: 'Computational protein design, CRISPR gene editing models, and synthetic biology',
    enabled: true,
  },

  // --- Quantum Deep Physics ---
  {
    id: 'src_prx_quantum',
    name: 'PRX Quantum (APS)',
    url: 'https://journals.aps.org/prxquantum/',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Fault-tolerant topological error correction, superconducting qubits, and neutral atoms',
    enabled: true,
  },
  {
    id: 'src_quantum_journal',
    name: 'Quantum Journal',
    url: 'https://quantum-journal.org/',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Diamond open-access peer-reviewed quantum algorithms and computational complexity',
    enabled: true,
  },
  {
    id: 'src_npj_quantum',
    name: 'npj Quantum Information',
    url: 'https://www.nature.com/npjqi/',
    topic: 'Quantum Computing',
    scoutGroup: 'ai_quantum',
    focus: 'Quantum networking, photonic state teleportation, and quantum key distribution',
    enabled: true,
  },

  // --- Distributed Systems & IT Architecture ---
  {
    id: 'src_acm_queue',
    name: 'ACM Queue',
    url: 'https://queue.acm.org/',
    topic: 'Distributed Systems & IT',
    scoutGroup: 'net_sec',
    focus: 'Distributed consensus algorithms, memory barriers, real-world systems architecture',
    enabled: true,
  },
  {
    id: 'src_usenix_login',
    name: 'USENIX ;login:',
    url: 'https://www.usenix.org/publications/login',
    topic: 'Distributed Systems & IT',
    scoutGroup: 'net_sec',
    focus: 'SRE architectures, kernel eBPF tracing, scalable storage engines, and cloud reliability',
    enabled: true,
  },
  {
    id: 'src_aws_architecture',
    name: 'AWS Architecture Blog',
    url: 'https://aws.amazon.com/blogs/architecture/',
    topic: 'Distributed Systems & IT',
    scoutGroup: 'net_sec',
    focus: 'Multi-region active-active architectures, cellular cloud design, and partition tolerance',
    enabled: true,
  },
  {
    id: 'src_netflix_tech',
    name: 'Netflix Technology Blog',
    url: 'https://netflixtechblog.com/',
    topic: 'Distributed Systems & IT',
    scoutGroup: 'net_sec',
    focus: 'Chaos engineering, terabit media streaming pipelines, and microservice resiliency',
    enabled: true,
  },
];

export interface AppSettings {
  geminiApiKeyConfigured: boolean;
  geminiApiKeyMasked: string;
  scoutModel: string;
  curatorModel: string;
  drafterModel: string;
  appUrl: string;
  linkedInClientId: string;
  linkedInClientSecretConfigured: boolean;
  linkedInClientSecretMasked: string;
}

export interface SettingsUpdatePayload {
  geminiApiKey?: string;
  scoutModel?: string;
  curatorModel?: string;
  drafterModel?: string;
  appUrl?: string;
  linkedInClientId?: string;
  linkedInClientSecret?: string;
}

