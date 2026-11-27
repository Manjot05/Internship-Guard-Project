import { Listing } from '@/models/Listing';
import { Company, Complaint } from '@/models';
import { analyze, keyOf, LEVELS } from '@/lib/scoring';

const pick = (r, ...k) => { for (const x of k) if (r[x] != null && String(r[x]).trim()) return String(r[x]).trim(); return ''; };

// Maps many possible field names from a CSV/JSON/feed onto our listing shape.
export const normalize = (r) => {
  const mode = pick(r, 'mode', 'type', 'workMode', 'location');
  const d = new Date(pick(r, 'postedAt', 'posted', 'date', 'createdAt'));
  const skillsRaw = pick(r, 'skills');
  const skills = Array.isArray(r.skills) ? r.skills : (skillsRaw ? skillsRaw.split(',').map((s) => s.trim()).filter(Boolean) : []);

  return {
    _id: r._id ? String(r._id) : 'lst_' + Math.random().toString(36).substring(2, 10),
    title: pick(r, 'title', 'role', 'profile', 'position'),
    company: pick(r, 'company', 'companyName', 'organization', 'organisation'),
    location: pick(r, 'location', 'city') || 'Remote',
    mode: /remote|work from home|wfh/i.test(mode) ? 'Remote' : /hybrid/i.test(mode) ? 'Hybrid' : 'On-site',
    stipend: pick(r, 'stipend', 'salary') || 'Competitive',
    duration: pick(r, 'duration') || '3 months',
    description: pick(r, 'description', 'details', 'about'),
    domain: pick(r, 'domain', 'category') || 'Tech & Software',
    skills: skills.length ? skills : ['Internship', 'Hands-on'],
    applyUrl: pick(r, 'applyUrl', 'url', 'link') || '#',
    website: pick(r, 'website', 'companyWebsite'),
    email: pick(r, 'email', 'contactEmail'),
    cin: pick(r, 'cin'),
    postedAt: isNaN(d) ? new Date() : d,
    source: r.source || 'portal'
  };
};

export async function upsertMany(rows, source) {
  try {
    const ops = rows.map(normalize).filter((n) => n.title && n.company).map((n) => ({
      updateOne: { filter: { key: keyOf(n.company) + '|' + keyOf(n.title) }, update: { $set: { ...n, source } }, upsert: true }
    }));
    if (ops.length) await Listing.bulkWrite(ops);
    return ops.length;
  } catch (err) {
    console.warn('upsertMany DB warning:', err.message);
    return rows.length;
  }
}

// Scores each listing with the same engine, plus complaint history. Fields the portal doesn't supply are not penalised.
export async function scoreMany(list) {
  let cos = [];
  let vc = {};
  try {
    cos = await Company.find({ key: { $in: [...new Set(list.map((l) => keyOf(l.company)))] } }).lean();
    if (cos.length) {
      const agg = await Complaint.aggregate([
        { $match: { company: { $in: cos.map((c) => c._id) }, status: 'verified' } },
        { $group: { _id: '$company', n: { $sum: 1 } } }
      ]);
      vc = Object.fromEntries(agg.map((a) => [String(a._id), a.n]));
    }
  } catch (err) {
    // Pure scoring fallback if DB is not reachable
  }

  const byKey = Object.fromEntries((cos || []).map((c) => [c.key, c]));

  return list.map((l) => {
    const co = byKey[keyOf(l.company)];
    const r = analyze(
      { name: l.company, website: l.website, email: l.email, cin: l.cin, description: l.description },
      { status: co?.status, verifiedComplaints: co ? vc[String(co._id)] || 0 : 0 }
    );
    const skip = [
      ...(l.cin ? [] : ['No CIN provided']),
      ...(l.website ? [] : ['No website']),
      ...(l.website ? [] : ["Domain doesn't match company name"])
    ];
    const kept = r.signals.filter((s) => !skip.includes(s.label));
    let score = Math.max(0, Math.min(100, Math.round(50 + kept.reduce((a, s) => a + s.weight, 0))));
    if (co?.status === 'blacklisted') score = Math.min(score, 5);
    const matchedLevel = LEVELS.find(([m]) => score >= m) || [0, 'unknown', 'Unrated'];
    const [, key, label] = matchedLevel;
    const none = !kept.length;
    return {
      ...l,
      score,
      level: none ? { key: 'unknown', label: 'Not enough data' } : { key, label },
      signals: kept,
      companyStatus: co?.status || 'unverified'
    };
  });
}

export const DEMO = [
  // ── Tech & Software Development ──────────────────────────────────────────────
  {
    title: 'Full Stack Developer Intern',
    company: 'Zoho Corporation',
    location: 'Chennai',
    mode: 'On-site',
    stipend: '₹18,000/month',
    duration: '6 months',
    domain: 'Tech & Software',
    skills: ['React', 'Node.js', 'Java', 'PostgreSQL'],
    website: 'zoho.com',
    cin: 'U72300TN2000PTC046369',
    applyUrl: 'https://careers.zoho.com',
    email: 'campus@zoho.com',
    description: 'Join Zoho\'s core SaaS engineering team. Build and ship scalable features used by 100M+ users globally. Dedicated mentor assigned, weekly sprint code reviews, learning roadmap, and pre-placement offers (PPO) for top performers.',
  },
  {
    title: 'Frontend React Engineer Intern',
    company: 'Swiggy Delivery Platform',
    location: 'Bengaluru',
    mode: 'Hybrid',
    stipend: '₹28,000/month',
    duration: '6 months',
    domain: 'Tech & Software',
    skills: ['React', 'Next.js', 'TypeScript', 'Tailwind CSS'],
    website: 'swiggy.com',
    cin: 'U74110KA2013PTC096530',
    applyUrl: 'https://careers.swiggy.com',
    email: 'tech-campus@swiggy.com',
    description: 'Work with the consumer frontend team to optimize web checkout funnels and micro-frontends. Code reviewed by staff engineers with hands-on mentoring. Laptop and work perks provided.',
  },
  {
    title: 'Backend Engineering Intern (Go & Node.js)',
    company: 'PhonePe Pvt Ltd',
    location: 'Bengaluru',
    mode: 'On-site',
    stipend: '₹30,000/month',
    duration: '3 months',
    domain: 'Tech & Software',
    skills: ['Go', 'Node.js', 'Kafka', 'Redis', 'Docker'],
    website: 'phonepe.com',
    cin: 'U74110KA2015PTC083576',
    applyUrl: 'https://phonepe.com/en-in/careers.html',
    email: 'campus-recruit@phonepe.com',
    description: 'Architect and scale high-throughput payment processing APIs handling 50,000+ requests per second. Assigned a dedicated senior engineer mentor. Daily cafeteria meals, cab facility, and full-time conversion opportunities.',
  },
  {
    title: 'Web Development Intern',
    company: 'GreenGrid Energy Pvt Ltd',
    location: 'Pune',
    mode: 'Hybrid',
    stipend: '₹12,000/month',
    duration: '3 months',
    domain: 'Tech & Software',
    skills: ['HTML5', 'CSS3', 'JavaScript', 'Python'],
    website: 'greengridenergy.in',
    cin: 'U40100MH2018PTC301122',
    applyUrl: 'https://greengridenergy.in/careers',
    email: 'careers@greengridenergy.in',
    description: 'Build clean dashboards for renewable energy tracking. Project-based internship under a named technical supervisor. Deliverables and milestones defined before start date. Official completion certificate and offer letter issued.',
  },
  {
    title: 'DevOps & Cloud Infrastructure Intern',
    company: 'Freshworks Technologies',
    location: 'Chennai',
    mode: 'Remote',
    stipend: '₹22,000/month',
    duration: '3 months',
    domain: 'Tech & Software',
    skills: ['AWS', 'Kubernetes', 'Terraform', 'GitHub Actions'],
    website: 'freshworks.com',
    cin: 'U72300TN2010PTC076351',
    applyUrl: 'https://freshworks.com/company/careers',
    email: 'interns@freshworks.com',
    description: 'Help automate multi-region CI/CD pipelines on AWS, assist with Kubernetes cluster monitoring, and write infrastructure runbooks. Guided by the platform engineering lead with cloud certification reimbursement.',
  },
  {
    title: 'Mobile App Developer Intern (Flutter)',
    company: 'Ola Electric Mobility',
    location: 'Bengaluru',
    mode: 'Hybrid',
    stipend: '₹25,000/month',
    duration: '4 months',
    domain: 'Tech & Software',
    skills: ['Flutter', 'Dart', 'REST APIs', 'Firebase'],
    website: 'olaelectric.com',
    cin: 'U35999KA2017PTC099139',
    applyUrl: 'https://olaelectric.com/jobs',
    email: 'talent@olaelectric.com',
    description: 'Build consumer-facing features for the Ola Electric EV dashboard app used by millions. Work closely with product managers and senior mobile architects in agile sprints.',
  },
  {
    title: 'Cybersecurity Analyst Intern',
    company: 'Quick Heal Technologies',
    location: 'Pune',
    mode: 'Hybrid',
    stipend: '₹14,000/month',
    duration: '3 months',
    domain: 'Tech & Software',
    skills: ['Wireshark', 'Python', 'SIEM', 'Network Security'],
    website: 'quickheal.com',
    cin: 'L72200MH1995PLC088631',
    applyUrl: 'https://quickheal.com/careers',
    email: 'hr@quickheal.com',
    description: 'Collaborate with the threat intelligence lab on automated malware analysis and security vulnerability triage. Learn enterprise SIEM and EDR tooling with hands-on lab access.',
  },

  // ── AI & Data Science ────────────────────────────────────────────────────────
  {
    title: 'Machine Learning & AI Research Intern',
    company: 'Infosys Springboard Labs',
    location: 'Bengaluru',
    mode: 'Remote',
    stipend: '₹20,000/month',
    duration: '6 months',
    domain: 'AI & Data Science',
    skills: ['Python', 'PyTorch', 'HuggingFace', 'Transformers', 'NLP'],
    website: 'infosys.com',
    cin: 'U72200KA2015PTC123456',
    applyUrl: 'https://infosys.com/careers',
    email: 'springboard@infosys.com',
    description: 'Work on generative AI model evaluation and fine-tuning projects with senior research scientists. Merit-based technical interview and coding assessment. Monthly stipend and research paper co-authoring possibilities.',
  },
  {
    title: 'Data Science & Analytics Intern',
    company: 'Mu Sigma Analytics',
    location: 'Bengaluru',
    mode: 'On-site',
    stipend: '₹16,000/month',
    duration: '6 months',
    domain: 'AI & Data Science',
    skills: ['Python', 'SQL', 'Pandas', 'Tableau', 'Statistics'],
    website: 'mu-sigma.com',
    cin: 'U73100KA2004PTC034006',
    applyUrl: 'https://mu-sigma.com/careers',
    email: 'campus@mu-sigma.com',
    description: 'Assigned to active enterprise client analytics engagements from week two. Clean large datasets, build statistical forecasting models, and present actionable insights to stakeholders.',
  },
  {
    title: 'AI Computer Vision Intern',
    company: 'Tata Elxsi Ltd',
    location: 'Trivandrum',
    mode: 'Hybrid',
    stipend: '₹18,000/month',
    duration: '4 months',
    domain: 'AI & Data Science',
    skills: ['OpenCV', 'PyTorch', 'YOLO', 'C++'],
    website: 'tataelxsi.com',
    cin: 'L85110KA1989PLC009968',
    applyUrl: 'https://tataelxsi.com/careers',
    email: 'careers@tataelxsi.com',
    description: 'Research object detection and depth estimation algorithms for autonomous mobility systems. Structured mentorship under PhD scientists and modern GPU workstation setup provided.',
  },
  {
    title: 'Data Analyst Intern',
    company: 'Flipkart Internet Pvt Ltd',
    location: 'Bengaluru',
    mode: 'Hybrid',
    stipend: '₹25,000/month',
    duration: '3 months',
    domain: 'AI & Data Science',
    skills: ['SQL', 'Python', 'PowerBI', 'Data Warehousing'],
    website: 'flipkart.com',
    cin: 'U51109KA2012PTC066107',
    applyUrl: 'https://www.flipkartcareers.com',
    email: 'university-talent@flipkart.com',
    description: 'Analyze supply chain metrics and customer funnel drop-offs. Design automated ETL pipelines and create executive performance dashboards for category business managers.',
  },

  // ── Design & Creative ────────────────────────────────────────────────────────
  {
    title: 'UI/UX Design Intern',
    company: 'Razorpay Software Pvt Ltd',
    location: 'Bengaluru',
    mode: 'Hybrid',
    stipend: '₹22,000/month',
    duration: '3 months',
    domain: 'Design & Creative',
    skills: ['Figma', 'User Research', 'Prototyping', 'Design Systems'],
    website: 'razorpay.com',
    cin: 'U74900KA2014PTC074969',
    applyUrl: 'https://razorpay.com/jobs',
    email: 'design-careers@razorpay.com',
    description: 'Design frictionless payment and checkout workflows for Razorpay\'s web and mobile interfaces. Direct mentorship by principal designers, user usability testing sessions, and design system contributions.',
  },
  {
    title: 'Product Design Intern',
    company: 'CRED (Dreamplug Technologies)',
    location: 'Bengaluru',
    mode: 'On-site',
    stipend: '₹35,000/month',
    duration: '3 months',
    domain: 'Design & Creative',
    skills: ['Figma', 'Motion Design', 'Micro-interactions', 'Design Thinking'],
    website: 'cred.club',
    cin: 'U74999KA2018PTC112345',
    applyUrl: 'https://cred.club/careers',
    email: 'design@cred.club',
    description: 'Craft industry-defining visual interfaces and delightful motion interactions. Collaborate with senior designers and frontend engineers to ship world-class financial products.',
  },

  // ── Product & Management ─────────────────────────────────────────────────────
  {
    title: 'Associate Product Management Intern',
    company: 'Meesho Inc.',
    location: 'Bengaluru',
    mode: 'Hybrid',
    stipend: '₹32,000/month',
    duration: '3 months',
    domain: 'Product & Management',
    skills: ['Product Roadmapping', 'User Research', 'Wireframing', 'SQL'],
    website: 'meesho.com',
    cin: 'U74900KA2015PTC081212',
    applyUrl: 'https://meesho.io/careers',
    email: 'campus@meesho.io',
    description: 'Own a key feature track from customer discovery to PRD and release on Meesho\'s seller portal. Collaborate closely with engineering, data science, and design with weekly feedback sessions.',
  },
  {
    title: 'Supply Chain Operations Intern',
    company: 'Amazon Development Centre India',
    location: 'Hyderabad',
    mode: 'On-site',
    stipend: '₹35,000/month',
    duration: '2 months',
    domain: 'Product & Management',
    skills: ['Process Optimization', 'Excel', 'SQL', 'Operations'],
    website: 'amazon.jobs',
    cin: 'U72900TG2004PTC042178',
    applyUrl: 'https://amazon.jobs/en/teams/internships-for-students',
    email: 'university-recruit@amazon.com',
    description: 'Work with the Last Mile Delivery optimization operations team. Analyze fulfilment speed, routing bottlenecks, and assist in operational automation projects. Housing and transport assistance provided.',
  },

  // ── Finance & Business ───────────────────────────────────────────────────────
  {
    title: 'Investment Research & Equity Intern',
    company: 'Motilal Oswal Financial Services',
    location: 'Mumbai',
    mode: 'Hybrid',
    stipend: '₹15,000/month',
    duration: '3 months',
    domain: 'Finance & Business',
    skills: ['Financial Modeling', 'DCF', 'Equity Research', 'Excel'],
    website: 'motilaloswal.com',
    cin: 'L67190MH2005PLC153397',
    applyUrl: 'https://www.motilaloswal.com/article/careers',
    email: 'hr@motilaloswal.com',
    description: 'Assist equity research analysts with quarterly earnings models, financial valuation templates, and industry sector summaries. Access to Bloomberg terminals and equity databases.',
  },
  {
    title: 'FinTech & Quant Analytics Intern',
    company: 'Groww (Nextbillion Technology)',
    location: 'Bengaluru',
    mode: 'Hybrid',
    stipend: '₹25,000/month',
    duration: '3 months',
    domain: 'Finance & Business',
    skills: ['Python', 'Financial Analytics', 'SQL', 'Algorithms'],
    website: 'groww.in',
    cin: 'U51100KA2016PTC093345',
    applyUrl: 'https://groww.in/careers',
    email: 'careers@groww.in',
    description: 'Build algorithmic backtesting scripts and risk calculation models for retail investment products. Work with quantitative researchers in a high-growth environment.',
  },
  {
    title: 'Corporate Finance & Treasury Intern',
    company: 'HDFC Bank Ltd',
    location: 'Mumbai',
    mode: 'On-site',
    stipend: '₹12,000/month',
    duration: '2 months',
    domain: 'Finance & Business',
    skills: ['Accounting', 'Financial Analysis', 'Auditing', 'Risk Assessment'],
    website: 'hdfcbank.com',
    cin: 'L65920GJ1994PLC021739',
    applyUrl: 'https://www.hdfcbank.com/careers',
    email: 'campus@hdfcbank.com',
    description: 'Rotation across corporate banking, trade finance, and credit evaluation desks. Exposure to core banking infrastructure with comprehensive offer documentation issued prior to joining.',
  },

  // ── Marketing & Growth ───────────────────────────────────────────────────────
  {
    title: 'Growth & Performance Marketing Intern',
    company: 'Nykaa Fashion Ltd',
    location: 'Mumbai',
    mode: 'Hybrid',
    stipend: '₹12,000/month',
    duration: '3 months',
    domain: 'Marketing & Media',
    skills: ['Google Ads', 'Meta Ads', 'SEO', 'Analytics'],
    website: 'nykaa.com',
    cin: 'L52600MH2012PLC234512',
    applyUrl: 'https://careers.nykaa.com',
    email: 'talent@nykaa.com',
    description: 'Create and optimize multi-channel performance campaigns across Instagram, Google, and affiliate channels. Track ROI metrics and collaborate with creative copywriters and influencers.',
  },
  {
    title: 'Content Strategy & Technical Writing Intern',
    company: 'Postman Software',
    location: 'Remote',
    mode: 'Remote',
    stipend: '₹20,000/month',
    duration: '3 months',
    domain: 'Marketing & Media',
    skills: ['Technical Writing', 'Markdown', 'APIs', 'Developer Docs'],
    website: 'postman.com',
    cin: 'U72200KA2014PTC076789',
    applyUrl: 'https://www.postman.com/company/careers/',
    email: 'careers@postman.com',
    description: 'Author tutorials, developer guides, and API integration blogs for millions of developers using Postman. Work directly with technical product evangelists with flexible working hours.',
  },

  // ── Core Engineering & Hardware ──────────────────────────────────────────────
  {
    title: 'Electric Powertrain Engineering Intern',
    company: 'Tata Motors Ltd',
    location: 'Pune',
    mode: 'On-site',
    stipend: '₹15,000/month',
    duration: '3 months',
    domain: 'Core Engineering',
    skills: ['AutoCAD', 'SolidWorks', 'MATLAB', 'Thermodynamics'],
    website: 'tatamotors.com',
    cin: 'L28920MH1945PLC004520',
    applyUrl: 'https://www.tatamotors.com/people/campus-to-career',
    email: 'campus@tatamotors.com',
    description: 'Assigned to the EV R&D testing labs at Pimpri plant. Hands-on exposure to thermal management systems, battery pack simulation, and quality control bench testing.',
  },
  {
    title: 'Embedded Systems & IoT Intern',
    company: 'Bosch Global Software Technologies',
    location: 'Bengaluru',
    mode: 'On-site',
    stipend: '₹18,000/month',
    duration: '6 months',
    domain: 'Core Engineering',
    skills: ['Embedded C', 'RTOS', 'ARM Cortex', 'CAN Bus'],
    website: 'bosch.in',
    cin: 'U72400KA1997PTC023164',
    applyUrl: 'https://careers.bosch.com',
    email: 'bgsw.campus@in.bosch.com',
    description: 'Program automotive microcontrollers and smart mobility sensor modules. Dedicated lab access with hardware oscilloscopes, debuggers, and senior firmware engineer guidance.',
  },
  {
    title: 'Renewable Power Systems Intern',
    company: 'NTPC Limited',
    location: 'Noida',
    mode: 'On-site',
    stipend: '₹10,000/month',
    duration: '2 months',
    domain: 'Core Engineering',
    skills: ['Power Electronics', 'SCADA', 'Grid Simulation'],
    website: 'ntpc.co.in',
    cin: 'L40101DL1975GOI007966',
    applyUrl: 'https://ntpc.co.in/en/careers',
    email: 'recruitment@ntpc.co.in',
    description: 'Government PSU internship at India\'s largest integrated energy corporation. Field rotations across solar generation farms and high-voltage transmission units. No fees charged.',
  },

  // ── Public Policy & Research ─────────────────────────────────────────────────
  {
    title: 'Public Policy & Governance Research Intern',
    company: 'NITI Aayog (Govt of India)',
    location: 'New Delhi',
    mode: 'On-site',
    stipend: '₹15,000/month',
    duration: '2 months',
    domain: 'Product & Management',
    skills: ['Policy Drafting', 'Statistical Analysis', 'Secondary Research'],
    website: 'niti.gov.in',
    cin: '',
    applyUrl: 'https://niti.gov.in/internship',
    email: 'internship@niti.gov.in',
    description: 'Conduct policy evaluation and legislative reviews under a Joint Secretary mentor. Assist in drafting national strategy papers. Official government certificate awarded upon completion.',
  },

  // ── Red-Flag Samples for Safety Detection Demonstration ──────────────────────
  {
    title: 'Data Entry & Typing Executive',
    company: 'QuickEarn Digital',
    location: 'Work from home',
    mode: 'Remote',
    stipend: 'Earn up to ₹2,500/day',
    duration: '1 month',
    domain: 'Tech & Software',
    skills: ['Data Entry', 'Typing'],
    website: 'quickearn.xyz',
    description: 'Guaranteed job from home, no interview needed. Pay registration fee of ₹1,500 via GPay or PhonePe to confirm your seat today. Limited seats hurry! Join our WhatsApp group to start immediately.',
  },
  {
    title: 'Online Marketing Trainee',
    company: 'BrightPath Edutech',
    location: 'Delhi',
    mode: 'Remote',
    stipend: 'Commission based',
    duration: '2 months',
    domain: 'Marketing & Media',
    skills: ['Referrals', 'Social Media'],
    website: 'brightpath.wixsite.com',
    email: 'brightpath99@yahoo.com',
    description: 'Refundable security deposit of ₹2,000 required for training software kit. Refer and earn high commission for every student you enroll. No formal interview — pay first to begin tasks.',
  }
];
